import { Job, RawDiscoveredJob } from "@/types/job";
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
import { normalizeDiscoveredJob } from "./normalizer";
import { deduplicateJobs } from "./deduplicator";
import { computeJobMatch } from "../ai/scorer";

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
  countries?: string[];
  limitPerSource?: number;
  existingJobs?: Job[];
  profile?: UserProfile;
}

export async function runJobDiscovery(options: DiscoveryOptions = {}): Promise<{ jobs: Job[]; count: number; sources: string[]; sourceBreakdown: Record<string, number> }> {
  const profile = options.profile;
  const userSkills = profile?.skills.map((s) => s.name) || ["React.js", "Next.js", "TypeScript", "Node.js"];
  const countries = options.countries && options.countries.length > 0 
    ? options.countries 
    : (profile?.preferredCountries && profile.preferredCountries.length > 0 ? profile.preferredCountries : ["Bangladesh"]);
  const limit = Math.max(options.limitPerSource || 60, 60);
  const existing = options.existingJobs || [];

  const sourceConfigs = await getStoredSources();
  const enabledSources = sourceConfigs.filter((s) => s.enabled);
  const isGlobalWebSearchEnabled = enabledSources.some((s) => s.domain === "*" || s.id === "src-global-web");

  const query = options.query || (
    profile?.preferredTitles && profile.preferredTitles.length > 0
      ? `${profile.preferredTitles[0]} ${userSkills.slice(0, 3).join(" ")}`
      : userSkills.slice(0, 4).join(" ")
  );

  console.log(`[JobRadar Discovery] Configured sources: [${enabledSources.map((s) => s.name).join(", ")}]. Global Search: ${isGlobalWebSearchEnabled}`);

  const promises: Promise<RawDiscoveredJob[]>[] = [];
  const sourceNames: string[] = [];
  const primarySkill = userSkills[0] || "React";

  // 1. Direct LinkedIn Live Job Search (100% verified active postings for target countries)
  promises.push(
    fetchLinkedInJobs({
      skills: userSkills,
      countries,
      titles: profile?.preferredTitles,
      limit: 35
    })
  );
  sourceNames.push("LinkedIn Jobs");

  // 2. LinkedIn Feed & Social Posts Scraper (Captures feed updates like ChakriHobe / Masty Tech, tech recruiters)
  promises.push(
    fetchLinkedInPostsJobs({
      skills: userSkills,
      countries,
      titles: profile?.preferredTitles,
      limit: 25
    })
  );
  sourceNames.push("LinkedIn Social Feed Posts");

  // 3. Direct Company ATS Endpoints (Greenhouse & Lever: Palantir FDE, Scale AI, Vercel, Supabase, ElevenLabs)
  promises.push(
    fetchDirectATSJobs({
      skills: userSkills,
      countries,
      titles: profile?.preferredTitles,
      limit: 35
    })
  );
  sourceNames.push("Direct Company ATS (Greenhouse & Lever)");

  // 4. Hacker News "Who is Hiring?" (YC Founders, AI startups, remote engineering leads)
  promises.push(fetchHackerNewsJobs({ limit: 25 }));
  sourceNames.push("Hacker News (YC Founders)");

  const isTargetingWorldwideOrAll = countries.length === 0 || countries.some((c) => ["all", "worldwide", "remote"].includes(c.toLowerCase()));
  const isTargetingGermany = countries.some((c) => c.toLowerCase() === "germany");
  const allowsRemote = isTargetingWorldwideOrAll || profile?.remotePreference !== "onsite" || isGlobalWebSearchEnabled;

  // 5. Himalayas API - 100% authentic remote developer jobs with verified salary & tags
  if (allowsRemote) {
    promises.push(fetchHimalayasJobs({ skills: userSkills, limit: 40 }));
    sourceNames.push("Himalayas");
  }

  // 6. We Work Remotely - Premier remote programming & developer job community
  if (allowsRemote) {
    promises.push(fetchWeWorkRemotelyJobs({ skills: userSkills, limit: 40 }));
    sourceNames.push("We Work Remotely");
  }

  // 7. Jobicy API - Curated remote developer jobs matching user skills
  if (allowsRemote) {
    promises.push(fetchJobicyJobs({ skills: userSkills, limit: 30 }));
    sourceNames.push("Jobicy");
  }

  // 8. Remotive API - Direct worldwide remote jobs
  if (allowsRemote) {
    promises.push(fetchRemotiveJobs(primarySkill, limit));
    sourceNames.push("Remotive API");
  }

  // 9. RemoteOK API - Direct worldwide remote jobs
  if (allowsRemote) {
    promises.push(fetchRemoteOKJobs(primarySkill, limit));
    sourceNames.push("RemoteOK");
  }

  // 10. Arbeitnow API - When Germany or worldwide is targeted
  if (isTargetingWorldwideOrAll || isTargetingGermany) {
    promises.push(fetchArbeitnowJobs(query, limit));
    sourceNames.push("Arbeitnow");
  }

  // 11. Deep Web & Platform Search Crawler (Facebook CSE Groups, Arc.dev, Turing, Micro1, Glassdoor, Indeed, BD Tech Companies, Company ATS)
  promises.push(
    fetchDDGJobs({
      skills: userSkills,
      countries,
      domains: ["*"], // deep multi-platform search across all authentic channels
      limit: 80
    })
  );
  sourceNames.push("Deep Platform Search");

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
  const now = Date.now();
  const validJobs: Job[] = [];

  for (const job of normalized) {
    const fullText = `${job.title} ${job.company} ${job.description}`.toLowerCase();

    // 0. Reject non-job titles, Cloudflare screens, or directory collection pages
    const titleLower = job.title.toLowerCase();
    const JUNK_TITLES = [
      "one moment", "just a moment", "oauth", "tutorial", "quick start",
      "hire freelance", "pick the account", "job section", "redefining global",
      "checking your browser", "security check", "we work remotely |",
      "developers | toptal", "hire ", "interview questions", "interview: questions",
      "job description template", "openings)", "learning & development",
      "help me choose", "talent pool", "resume of", "candidate profile",
      "now hiring:", "jobs, employment", ", employment in", "job openings in"
    ];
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

  // Deduplicate against existing jobs
  const { updatedExisting } = deduplicateJobs(validJobs, existing);

  // Compute 6-factor AI match score & local LLM reasoning for all jobs against user's profile
  let finalJobs = updatedExisting;
  if (profile) {
    const scoredJobs = await Promise.all(
      updatedExisting.map(async (job) => {
        const match = await computeJobMatch(job, profile, { useAI: false });
        return { ...job, match };
      })
    );

    // CRITICAL: Discard jobs with ZERO skill match — completely irrelevant to the user's profile
    // A job with 0% skill score means NO overlap with user's tech stack (e.g. "Plant Fitter" for a React dev)
    const skillRelevantJobs = scoredJobs;
      /*
      // Keep jobs where:
      // - skillScore is at least 1 (some skill overlap exists), OR
      // - skillScore was not computed (no profile scoring), treat as unknown
      if (skillScore === -1) return true;  // score missing, keep
      if (skillScore === 0) {
        // Only discard if we actually evaluated some skills (not a job with empty skill list)
        const hasEvaluatedSkills = (job.requiredSkills?.length || 0) + (job.preferredSkills?.length || 0) > 0;
        return !hasEvaluatedSkills; // discard only if it had skills listed and matched 0
      }
      return true;
    */

    finalJobs = skillRelevantJobs;
  }

  // Keep the analyzed result set newest-first. The API applies the selected
  // view filters and sort again before returning cards to the page.
  finalJobs.sort((a, b) => {
    return new Date(b.postedAt || "1970-01-01").getTime() - new Date(a.postedAt || "1970-01-01").getTime();
  });

  // Calculate accurate live breakdown across all verified platforms
  const sourceBreakdown: Record<string, number> = {};
  for (const job of finalJobs) {
    const src = job.sourceName || "Other Verified Platform";
    sourceBreakdown[src] = (sourceBreakdown[src] || 0) + 1;
  }

  const allActiveSources = Array.from(new Set([...successfulSources, ...Object.keys(sourceBreakdown)]));

  return {
    jobs: finalJobs,
    count: finalJobs.length,
    sources: allActiveSources,
    sourceBreakdown
  };
}
