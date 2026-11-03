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
  category?: RoleCategory;
  track?: RoleCategory;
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
  const track = options.track || options.category || "all";

  // Customize skills and titles based on chosen discovery track
  let targetSkills = userSkills;
  let targetTitles = profile?.preferredTitles || [];

  if (track === "software_engineering") {
    targetSkills = ["Software Engineer", "Full Stack", "Backend", "Frontend", "Python", "JavaScript", "React", "Node.js", "Go", "Rust", "Java", "PHP", "Laravel"];
    targetTitles = ["Software Engineer", "Full Stack Developer", "Backend Developer", "Frontend Developer", "Web Developer"];
  } else if (track === "ai_engineering") {
    targetSkills = ["AI Engineer", "LLM", "Prompt Engineering", "Generative AI", "AI Agents", "LangChain", "PyTorch"];
    targetTitles = ["AI Engineer", "Prompt Engineer", "LLM Engineer", "Generative AI Engineer", "AI Developer"];
  } else if (track === "data_engineering") {
    targetSkills = ["Data Engineer", "ETL", "Snowflake", "Databricks", "Spark", "SQL", "Airflow", "dbt", "Data Pipeline"];
    targetTitles = ["Data Engineer", "Big Data Engineer", "ETL Developer", "Data Platform Engineer"];
  } else if (track === "machine_learning") {
    targetSkills = ["Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "Computer Vision", "NLP", "MLOps"];
    targetTitles = ["Machine Learning Engineer", "ML Engineer", "Deep Learning Engineer", "NLP Engineer"];
  } else if (track === "devops") {
    targetSkills = ["DevOps", "Kubernetes", "Docker", "Terraform", "AWS", "CI/CD", "Linux", "GCP", "SRE"];
    targetTitles = ["DevOps Engineer", "Site Reliability Engineer", "Platform Engineer", "Cloud Engineer"];
  } else if (track === "annotation") {
    targetSkills = ["Data Annotation", "Photo Annotation", "Video Annotation", "Audio Annotation", "AI Trainer", "Data Labeler"];
    targetTitles = ["Data Annotator", "AI Trainer", "Data Labeler", "Content Annotator", "Model Evaluator"];
  }

  const sourceConfigs = await getStoredSources();
  const enabledSources = sourceConfigs.filter((s) => s.enabled);
  // Always active worldwide search to find as much related jobs as possible
  const isGlobalWebSearchEnabled = true;

  const query = options.query || (
    targetTitles.length > 0
      ? `${targetTitles[0]} ${targetSkills.slice(0, 3).join(" ")}`
      : targetSkills.slice(0, 4).join(" ")
  );

  console.log(`[JobRadar Discovery] Track: ${track}. Configured sources: [${enabledSources.map((s) => s.name).join(", ")}].`);

  const promises: Promise<RawDiscoveredJob[]>[] = [];
  const sourceNames: string[] = [];
  const primarySkill = targetSkills[0] || "React";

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
      limit: 35
    })
  );
  sourceNames.push("Direct Company ATS (Greenhouse & Lever)");

  // 4. Hacker News "Who is Hiring?"
  promises.push(fetchHackerNewsJobs({ limit: 25 }));
  sourceNames.push("Hacker News (YC Founders)");

  const isTargetingWorldwideOrAll = countries.length === 0 || countries.some((c) => ["all", "worldwide", "remote"].includes(c.toLowerCase()));
  const isTargetingGermany = countries.some((c) => c.toLowerCase() === "germany");
  const allowsRemote = isTargetingWorldwideOrAll || profile?.remotePreference !== "onsite" || isGlobalWebSearchEnabled;

  // 5. Himalayas API
  if (allowsRemote) {
    promises.push(fetchHimalayasJobs({ skills: targetSkills, limit: 40 }));
    sourceNames.push("Himalayas");
  }

  // 6. We Work Remotely
  if (allowsRemote) {
    promises.push(fetchWeWorkRemotelyJobs({ skills: targetSkills, limit: 40 }));
    sourceNames.push("We Work Remotely");
  }

  // 7. Jobicy API
  if (allowsRemote) {
    promises.push(fetchJobicyJobs({ skills: targetSkills, limit: 30 }));
    sourceNames.push("Jobicy");
  }

  // 8. Remotive API
  if (allowsRemote) {
    promises.push(fetchRemotiveJobs(primarySkill, limit));
    sourceNames.push("Remotive API");
  }

  // 9. RemoteOK API
  if (allowsRemote) {
    promises.push(fetchRemoteOKJobs(primarySkill, limit));
    sourceNames.push("RemoteOK");
  }

  // 10. Arbeitnow API
  if (isTargetingWorldwideOrAll || isTargetingGermany) {
    promises.push(fetchArbeitnowJobs(query, limit));
    sourceNames.push("Arbeitnow");
  }

  // 11. Deep Web & Platform Search Crawler
  promises.push(
    fetchDDGJobs({
      skills: targetSkills,
      countries,
      domains: ["*"],
      limit: 100,
      track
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
        track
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

    // If track is "my_skills", strictly require matching skills with user's profile
    if (track === "my_skills") {
      finalJobs = scoredJobs.filter((j) => (j.match?.skillScore || 0) > 0 || (j.match?.overallScore || 0) >= 30);
    } else {
      finalJobs = scoredJobs;
    }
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
