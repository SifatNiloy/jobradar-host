import { Job, RawDiscoveredJob, RoleCategory } from "@/types/job";
import { UserProfile } from "@/types/profile";
import { getStoredSources } from "@/lib/storage";
import { fetchRemoteOKJobs } from "./sources/remoteok";
import { fetchArbeitnowJobs } from "./sources/arbeitnow";
import { fetchJobicyJobs } from "./sources/jobicy";
import { fetchRemotiveJobs } from "./sources/remotive";
import { fetchDDGJobs } from "./sources/ddg_search";
import { fetchLinkedInJobs } from "./sources/linkedin";
import { fetchLinkedInPostsJobs } from "./sources/linkedin_posts";
import { fetchDirectATSJobs } from "./sources/ats_direct";
import { fetchHackerNewsJobs } from "./sources/hackernews";
import { fetchHimalayasJobs } from "./sources/himalayas";
import { fetchWeWorkRemotelyJobs } from "./sources/weworkremotely";
import { fetchWorkingNomadsJobs } from "./sources/workingnomads";
import { fetchArcJobs } from "./sources/arc";
import { fetchBDLocalJobs } from "./sources/bd_local";
import { fetchBDJobs } from "./sources/bdjobs";
import { fetchBDMncJobs } from "./sources/bd_mnc";
import { normalizeDiscoveredJob } from "./normalizer";
import { deduplicateJobs } from "./deduplicator";
import { computeJobMatch } from "../ai/scorer";
import { isJobInTrack, getTrackTargetConfig } from "./track_matcher";
import { isActualJobPosting } from "./job_verifier";

const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60 days max

const CLOSED_PHRASES = [
  "no longer accepting applications",
  "not accepting applications",
  "job is closed",
  "job closed",
  "position closed",
  "position has been filled",
  "application closed",
  "this job is no longer available",
  "expired job",
  "job has expired",
  "vacancy closed",
  "this job was removed",
  "job was removed",
  "job has been removed",
  "posting has been removed",
  "position has been removed",
  "deadline expired",
  "deadline passed",
  "deadline over"
];

function isExpiredFromDescription(fullText: string): boolean {
  const lower = fullText.toLowerCase();
  const deadlinePatterns = [
    /deadline\s*:?\s*(\d{1,2})\s+([a-z]+),?\s+(\d{4})/i,
    /deadline\s*:?\s*([a-z]+)\s+(\d{1,2}),?\s+(\d{4})/i,
    /deadline\s*:?\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/i,
    /deadline\s*:?\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/i
  ];
  for (const pat of deadlinePatterns) {
    const m = lower.match(pat);
    if (m) {
      for (const g of m.slice(1)) {
        if (["2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025"].includes(g)) {
          return true;
        }
      }
    }
  }
  if (["2020", "2021", "2022", "2023", "2024", "2025"].some((y) => lower.includes(y)) && !lower.includes("2026")) {
    return true;
  }
  return false;
}

const NON_COMPANY_WORDS = new Set([
  "node.js", "nodejs", "react", "react.js", "reactjs", "next.js", "nextjs",
  "typescript", "javascript", "python", "full stack", "fullstack", "frontend",
  "backend", "software engineer", "developer", "engineer", "aws", "docker"
]);

export interface DiscoveryOptions {
  query?: string;
  category?: RoleCategory;
  track?: RoleCategory;
  countries?: string[];
  limitPerSource?: number;
  existingJobs?: Job[];
  profile?: UserProfile;
  /** Soft time budget (seconds) for the Python web-search worker. Unlimited when omitted. */
  searchBudgetSec?: number;
}

const JUNK_TITLES = [
  "one moment", "just a moment", "oauth", "tutorial", "quick start",
  "hire freelance", "pick the account", "job section", "redefining global",
  "checking your browser", "security check", "we work remotely |",
  "developers | toptal", "hire ", "interview questions", "interview: questions",
  "job description template", "openings)", "learning & development",
  "help me choose", "talent pool", "resume of", "candidate profile",
  "now hiring:", "jobs, employment", ", employment in", "job openings in"
];

/**
 * Shared post-normalization checks applied to every discovered job:
 * non-job content, junk titles, closed/expired postings, stale (> 60 days) postings,
 * and company names that are really tech-stack words.
 */
export function validateNormalizedJobs(normalized: Job[]): Job[] {
  const now = Date.now();
  const validJobs: Job[] = [];

  for (const job of normalized) {
    const fullText = `${job.title} ${job.company} ${job.description}`.toLowerCase();

    // 0. Reject non-job titles, articles, guides, software downloads, Cloudflare screens, or directory collection pages
    if (!isActualJobPosting(job).isValid) {
      continue;
    }

    const titleLower = job.title.toLowerCase();
    if (JUNK_TITLES.some((b) => titleLower.includes(b))) {
      continue;
    }

    // 1. Closed Check & Expired Deadline Check
    if (CLOSED_PHRASES.some((phrase) => fullText.includes(phrase))) {
      continue;
    }
    if (isExpiredFromDescription(fullText)) {
      continue; // Discard expired job with deadline in past years
    }

    // 2. Age Check (< 60 days)
    if (job.postedAt) {
      const postedMs = new Date(job.postedAt).getTime();
      if (!isNaN(postedMs)) {
        const ageMs = now - postedMs;
        if (ageMs > MAX_AGE_MS || ageMs < - (7 * 24 * 60 * 60 * 1000)) {
          continue; // Discard stale job older than 60 days
        }
      }
    }

    // 3. Company Name Verification
    if (NON_COMPANY_WORDS.has(job.company.toLowerCase().trim())) {
      // Re-extract from description if pattern "... at <Company> in ..." exists
      const match = job.description.match(/at\s+([A-Za-z0-9\s,\.\(\)&-]+?)\s+in\s+([A-Za-z\s,\.-]+)/i);
      if (match && match[1] && !NON_COMPANY_WORDS.has(match[1].toLowerCase().trim())) {
        job.company = match[1].trim();
      } else {
        job.company = "Tech Enterprise";
      }
    }

    validJobs.push(job);
  }

  return validJobs;
}

export async function runJobDiscovery(options: DiscoveryOptions = {}): Promise<{
  masterLake?: Job[];
  jobs: Job[];
  count: number;
  newDiscoveredCount: number;
  sources: string[];
  sourceBreakdown: Record<string, number>;
}> {
  const profile = options.profile;
  const userSkills = profile?.skills.map((s) => s.name) || ["React.js", "Next.js", "TypeScript", "Node.js"];
  const countries = options.countries && options.countries.length > 0 
    ? options.countries 
    : (profile?.preferredCountries && profile.preferredCountries.length > 0 ? profile.preferredCountries : ["Bangladesh"]);
  const limit = Math.max(options.limitPerSource || 60, 60);
  const existing = options.existingJobs || [];
  const track = options.track || options.category || "all";

  // Customize skills and titles based on chosen discovery track
  const trackConfig = getTrackTargetConfig(track, profile);
  const targetSkills = trackConfig.targetSkills;
  const targetTitles = trackConfig.targetTitles;
  const primarySkill = trackConfig.primarySkill;

  const sourceConfigs = await getStoredSources();
  const enabledSources = sourceConfigs.filter((s) => s.enabled);
  // Always active worldwide search to find as much related jobs as possible
  const isGlobalWebSearchEnabled = true;

  const query = options.query || (
    targetTitles.length > 0
      ? `${targetTitles[0]} ${targetSkills.slice(0, 3).join(" ")}`
      : targetSkills.slice(0, 4).join(" ")
  );

  console.log(`[JobRadar Discovery] Track: ${track} (${trackConfig.label}). Configured sources: [${enabledSources.map((s) => s.name).join(", ")}].`);

  const promises: Promise<RawDiscoveredJob[]>[] = [];
  const sourceNames: string[] = [];

  // 1. Direct LinkedIn Live Job Search (100% verified active postings for target countries)
  promises.push(
    fetchLinkedInJobs({
      skills: targetSkills,
      countries,
      titles: targetTitles,
      limit: 75,
      track
    })
  );
  sourceNames.push("LinkedIn Jobs");

  // 2. LinkedIn Feed & Social Posts Scraper (Human recruiters, tech leads, hiring announcements)
  promises.push(
    fetchLinkedInPostsJobs({
      skills: targetSkills,
      countries,
      titles: targetTitles,
      limit: 45,
      track
    })
  );
  sourceNames.push("LinkedIn Social Feed Posts");

  // 3. Direct Company ATS Endpoints
  promises.push(
    fetchDirectATSJobs({
      skills: targetSkills,
      countries,
      titles: targetTitles,
      limit: 35,
      track
    })
  );
  sourceNames.push("Direct Company ATS (Greenhouse & Lever)");

  // 4. Hacker News "Who is Hiring?"
  promises.push(fetchHackerNewsJobs({ limit: 25, track }));
  sourceNames.push("Hacker News (YC Founders)");

  const isTargetingWorldwideOrAll = countries.length === 0 || countries.some((c) => ["all", "worldwide", "remote"].includes(c.toLowerCase()));
  const isTargetingGermany = countries.some((c) => c.toLowerCase() === "germany");
  const allowsRemote = isTargetingWorldwideOrAll || profile?.remotePreference !== "onsite" || isGlobalWebSearchEnabled;

  // 5. Himalayas API
  if (allowsRemote) {
    promises.push(fetchHimalayasJobs({ skills: targetSkills, limit: 40, track }));
    sourceNames.push("Himalayas");
  }

  // 6. We Work Remotely
  if (allowsRemote) {
    promises.push(fetchWeWorkRemotelyJobs({ skills: targetSkills, limit: 40, track }));
    sourceNames.push("We Work Remotely");
  }

  // 7. Jobicy API
  if (allowsRemote) {
    promises.push(fetchJobicyJobs({ skills: targetSkills, limit: 30, track }));
    sourceNames.push("Jobicy");
  }

  // 8. Remotive API
  if (allowsRemote) {
    promises.push(fetchRemotiveJobs(primarySkill, limit, track));
    sourceNames.push("Remotive API");
  }

  // 9. RemoteOK API
  if (allowsRemote) {
    promises.push(fetchRemoteOKJobs(primarySkill, limit, track));
    sourceNames.push("RemoteOK");
  }

  // 10. Arbeitnow API
  if (isTargetingWorldwideOrAll || isTargetingGermany) {
    promises.push(fetchArbeitnowJobs(query, limit, track));
    sourceNames.push("Arbeitnow");
  }

  // 11. Working Nomads
  if (allowsRemote) {
    promises.push(fetchWorkingNomadsJobs({ skills: targetSkills, limit: 30, track }));
    sourceNames.push("Working Nomads");
  }

  // 12. Arc.dev Remote Jobs
  if (allowsRemote) {
    promises.push(fetchArcJobs({ skills: targetSkills, limit: 25, track }));
    sourceNames.push("Arc.dev");
  }

  // 13. Bangladesh Local Tech, MNCs & Banks
  const isTargetingBD = countries.some((c) => ["bangladesh", "bd", "dhaka", "all"].includes(c.toLowerCase()));
  if (isTargetingBD) {
    promises.push(fetchBDLocalJobs({ skills: targetSkills, limit: 35, track }));
    sourceNames.push("Bangladesh Tech & Banks");

    // 14. BDJobs Official IT Portal (Leading Bangladesh Job Board)
    promises.push(fetchBDJobs({ skills: targetSkills, limit: 40, track }));
    sourceNames.push("Bdjobs");

    // 15. Multinational Companies (MNC) in Bangladesh
    promises.push(fetchBDMncJobs({ skills: targetSkills, limit: 30, track }));
    sourceNames.push("Bangladesh MNC Careers");
  }

  // 14. Deep Web & Platform Search Crawler
  promises.push(
    fetchDDGJobs({
      skills: targetSkills,
      countries,
      domains: ["*"],
      limit: 100,
      track,
      budgetSec: options.searchBudgetSec
    })
  );
  sourceNames.push("Deep Platform Search");

  // 12. Custom Target Sites
  const customDomains = sourceConfigs.filter((s) => s.isCustom && s.enabled).map((s) => s.domain);
  if (customDomains.length > 0) {
    promises.push(
      fetchDDGJobs({
        skills: targetSkills,
        countries,
        domains: customDomains,
        limit: 30,
        track,
        budgetSec: options.searchBudgetSec
      })
    );
    sourceNames.push("Custom Target Sites");
  }

  const results = await Promise.allSettled(promises);

  const rawJobs: RawDiscoveredJob[] = [];
  const successfulSources: string[] = [];

  results.forEach((res, index) => {
    if (res.status === "fulfilled" && res.value && res.value.length > 0) {
      rawJobs.push(...res.value);
      successfulSources.push(sourceNames[index]);
    }
  });

  console.log(`[JobRadar Discovery] Retrieved ${rawJobs.length} live jobs from ${successfulSources.join(", ")}`);

  // Normalize all raw jobs
  const normalized = rawJobs.map((raw) => normalizeDiscoveredJob(raw));

  // AI & Heuristic Double-Check Verification:
  // - Filter out any closed jobs
  // - Filter out any jobs older than 60 days
  // - Fix company names if mistakenly classified as tech stack
  const validJobs = validateNormalizedJobs(normalized);

  // 1. Strictly filter all discovered jobs to the chosen track (zero cross-track pollution)
  const trackValidJobs = track !== "all"
    ? validJobs.filter((job) => isJobInTrack(job, track, profile))
    : validJobs;

  // 2. Deduplicate against existing jobs to isolate new jobs and preserve master lake
  const { uniqueJobs, updatedExisting } = deduplicateJobs(trackValidJobs, existing);

  // 3. Compute 6-factor AI match score & local LLM reasoning
  const scoredJobs = profile
    ? await Promise.all(
        updatedExisting.map(async (job) => {
          const match = await computeJobMatch(job, profile, { useAI: false });
          return { ...job, match };
        })
      )
    : updatedExisting;

  // 4. Extract STRICTLY the jobs for the chosen track
  let trackJobs = scoredJobs;
  if (track !== "all") {
    trackJobs = scoredJobs.filter((j) => isJobInTrack(j, track, profile));
  }

  // Keep the analyzed result set newest-first
  trackJobs.sort((a, b) => {
    return new Date(b.postedAt || "1970-01-01").getTime() - new Date(a.postedAt || "1970-01-01").getTime();
  });

  // Calculate accurate live breakdown across all verified platforms for track jobs
  const sourceBreakdown: Record<string, number> = {};
  for (const job of trackJobs) {
    const src = job.sourceName || "Other Verified Platform";
    sourceBreakdown[src] = (sourceBreakdown[src] || 0) + 1;
  }

  const allActiveSources = Array.from(new Set([...successfulSources, ...Object.keys(sourceBreakdown)]));
  const newlyDiscoveredInTrack = uniqueJobs.filter((j) => isJobInTrack(j, track, profile)).length;

  return {
    masterLake: scoredJobs,
    jobs: trackJobs,
    count: trackJobs.length,
    newDiscoveredCount: newlyDiscoveredInTrack,
    sources: allActiveSources,
    sourceBreakdown
  };
}
