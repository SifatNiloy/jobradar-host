import { RawDiscoveredJob } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { isJobInTrack } from "../track_matcher";

export interface LinkedInSearchParams {
  skills?: string[];
  countries?: string[];
  titles?: string[];
  limit?: number;
  track?: string;
}

export async function fetchLinkedInJobs(params: LinkedInSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const seenUrls = new Set<string>();

  const skills = params.skills && params.skills.length > 0 ? params.skills : ["React", "Node.js"];
  const countries = params.countries && params.countries.length > 0 ? params.countries : ["Bangladesh"];
  const titles = params.titles && params.titles.length > 0 ? params.titles : ["Software Engineer", "Full Stack Developer"];
  const targetLimit = Math.max(params.limit || 80, 50);
  const track = (params.track || "all").toLowerCase().trim();

  // Dynamic track-specific taxonomy
  let trackRoles: string[] = [];
  if (track === "ai_engineering" || track === "ai" || track === "ml_ai") {
    trackRoles = [
      "AI Engineer",
      "Generative AI",
      "LLM Engineer",
      "Prompt Engineer",
      "Machine Learning Engineer",
      "AI Developer",
      "AI Specialist",
      "LangChain Developer"
    ];
  } else if (track === "data_engineering" || track === "data") {
    trackRoles = [
      "Data Engineer",
      "Big Data Engineer",
      "ETL Developer",
      "Snowflake Data Engineer",
      "Databricks Engineer",
      "Data Platform Engineer",
      "Spark Developer",
      "Data Warehouse Engineer"
    ];
  } else if (track === "machine_learning" || track === "ml") {
    trackRoles = [
      "Machine Learning Engineer",
      "MLOps Engineer",
      "Deep Learning Engineer",
      "Computer Vision Engineer",
      "NLP Engineer",
      "Applied ML Scientist"
    ];
  } else if (track === "devops" || track === "sre" || track === "cloud") {
    trackRoles = [
      "DevOps Engineer",
      "Site Reliability Engineer",
      "Platform Engineer",
      "Cloud Engineer",
      "Kubernetes Engineer",
      "AWS Solutions Architect",
      "SRE"
    ];
  } else if (track === "annotation" || track === "data_annotation") {
    trackRoles = [
      "Data Annotator",
      "AI Trainer",
      "Data Labeler",
      "Data Annotation Specialist",
      "Model Evaluator",
      "Annotation Specialist"
    ];
  } else if (track === "software_engineering" || track === "swe" || track === "mern" || track === "python") {
    trackRoles = [
      "Software Engineer",
      "Web Developer",
      "Full Stack Developer",
      "Backend Developer",
      "Frontend Developer",
      "Python Developer",
      "React Developer",
      "Node.js Developer",
      "Laravel Developer",
      "Spring Boot Developer",
      "Java Developer",
      "Flutter Developer",
      "Mobile App Developer",
      "MERN Stack Developer"
    ];
  } else if (track === "my_skills") {
    trackRoles = [
      ...titles,
      `${skills[0] || "React"} Developer`,
      `${skills[1] || "Full Stack"} Engineer`,
      "Software Engineer"
    ];
  } else {
    // All tracks
    trackRoles = [
      "Software Engineer",
      "Full Stack Developer",
      "Backend Developer",
      "Frontend Developer",
      "Python Developer",
      "AI Engineer",
      "Data Engineer",
      "Machine Learning Engineer",
      "DevOps Engineer",
      "Data Annotator"
    ];
  }

  // Build targeted search queries across full tech taxonomy
  const searchQueries: Array<{ keywords: string; location: string; remoteOnly?: boolean }> = [];

  for (const country of countries) {
    const cLower = country.toLowerCase().trim();
    const isRemote = cLower === "worldwide" || cLower === "remote" || cLower === "all";

    if (isRemote) {
      for (const role of trackRoles.slice(0, 5)) {
        searchQueries.push({
          keywords: role,
          location: "",
          remoteOnly: true
        });
      }
    } else {
      for (const role of trackRoles.slice(0, 6)) {
        searchQueries.push({
          keywords: role,
          location: country,
          remoteOnly: false
        });
      }
      // If Bangladesh, add explicit Dhaka query
      if (cLower === "bangladesh" || cLower === "bd") {
        for (const role of trackRoles.slice(0, 4)) {
          searchQueries.push({
            keywords: role,
            location: "Dhaka",
            remoteOnly: false
          });
        }
      }
    }
  }

  // Deduplicate queries
  const seenQueryKey = new Set<string>();
  const uniqueQueries: Array<{ keywords: string; location: string; remoteOnly?: boolean }> = [];
  for (const q of searchQueries) {
    const key = `${q.keywords}|${q.location}|${q.remoteOnly}`;
    if (!seenQueryKey.has(key)) {
      seenQueryKey.add(key);
      uniqueQueries.push(q);
      if (uniqueQueries.length >= 14) break;
    }
  }

  const found = await searchLinkedInGuestJobs(uniqueQueries, {
    pageOffsets: [0, 25, 50],
    timeWindow: "r2592000",
    fallbackSkills: skills,
    perQueryLimit: targetLimit,
    filter: (candidateJob) => !(track && track !== "all" && !isJobInTrack(candidateJob, track)),
  });
  for (const job of found) {
    if (seenUrls.has(job.sourceUrl)) continue;
    seenUrls.add(job.sourceUrl);
    jobs.push(job);
  }

  console.log(`[JobRadar LinkedIn] Discovered ${jobs.length} verified live jobs directly from LinkedIn`);
  return jobs.slice(0, targetLimit);
}

export interface LinkedInGuestQuery {
  keywords: string;
  location: string;
  remoteOnly?: boolean;
}

export interface LinkedInGuestSearchOptions {
  /** Result offsets to request per query (LinkedIn pages hold 25 cards). */
  pageOffsets?: number[];
  /** LinkedIn f_TPR window, e.g. "r604800" (past week) or "r2592000" (past month). */
  timeWindow?: string;
  /** Max number of queries in flight at once (keeps LinkedIn from throttling us). */
  concurrency?: number;
  /** Skills attached to a card when none can be detected from its title. */
  fallbackSkills?: string[];
  perQueryLimit?: number;
  /** Return false to drop a parsed card. */
  filter?: (job: RawDiscoveredJob) => boolean;
}

const LINKEDIN_FETCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
};

const KNOWN_TITLE_SKILLS = [
  "React", "React.js", "Next.js", "TypeScript", "Node.js", "JavaScript",
  "Python", "Tailwind CSS", "MongoDB", "PostgreSQL", "AWS", "Docker",
  "GraphQL", "Vue.js", "Angular", "Go", "Java", "REST APIs", "MERN", "Full Stack",
  "PyTorch", "TensorFlow", "Snowflake", "Databricks", "Kubernetes"
];

function parseLinkedInCard(card: string, query: LinkedInGuestQuery, fallbackSkills: string[]): RawDiscoveredJob | null {
  const titleMatch = card.match(/<h3 class="base-search-card__title">([\s\S]*?)<\/h3>/);
  const compMatch = card.match(/<h4 class="base-search-card__subtitle">([\s\S]*?)<\/h4>/);
  const locMatch = card.match(/<span class="job-search-card__location">([\s\S]*?)<\/span>/);
  const dateMatch = card.match(/<time[^>]*datetime="([^"]*)"/);
  const linkMatch = card.match(/<a class="base-card__full-link[^"]*" href="([^"]*)"/);
  const logoMatch = card.match(/<img[^>]+(?:data-delayed-url|src)="([^"]*)"/);

  if (!titleMatch || !compMatch || !linkMatch) return null;

  const cleanTitle = decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "").trim());
  const cleanComp = decodeHtmlEntities(compMatch[1].replace(/<[^>]+>/g, "").trim());
  const cleanLoc = locMatch ? decodeHtmlEntities(locMatch[1].replace(/<[^>]+>/g, "").trim()) : (query.location || "Remote");
  const rawLink = linkMatch[1].split("?")[0].trim();
  const postedDate = dateMatch ? dateMatch[1].trim() : new Date().toISOString().split("T")[0];
  const logoUrl = logoMatch ? logoMatch[1].trim() : null;

  // Determine remote type
  const locLower = cleanLoc.toLowerCase();
  const titleLower = cleanTitle.toLowerCase();
  let remoteType: "remote" | "hybrid" | "onsite" = "onsite";
  if (query.remoteOnly || locLower.includes("remote") || titleLower.includes("remote") || locLower.includes("work from home")) {
    remoteType = "remote";
  } else if (locLower.includes("hybrid") || titleLower.includes("hybrid")) {
    remoteType = "hybrid";
  }

  // Detect country
  let country = query.location || "Worldwide";
  if (locLower.includes("bangladesh") || locLower.includes("dhaka") || locLower.includes("chattogram") || locLower.includes("sylhet")) {
    country = "Bangladesh";
  } else if (locLower.includes("united states") || locLower.includes("usa") || locLower.includes(", ca") || locLower.includes(", ny") || locLower.includes(", tx")) {
    country = "United States";
  } else if (locLower.includes("germany") || locLower.includes("berlin") || locLower.includes("munich")) {
    country = "Germany";
  } else if (locLower.includes("united kingdom") || locLower.includes("london") || locLower.includes("uk")) {
    country = "United Kingdom";
  } else if (remoteType === "remote") {
    country = query.location || "Remote / Worldwide";
  }

  // Determine seniority
  let seniorityLevel: "junior" | "mid" | "senior" = "mid";
  if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal")) {
    seniorityLevel = "senior";
  } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") || titleLower.includes("trainee") || titleLower.includes("entry")) {
    seniorityLevel = "junior";
  }

  // Extract skills from title
  const detectedSkills: string[] = [];
  for (const sk of KNOWN_TITLE_SKILLS) {
    if (new RegExp(`\\b${sk.replace(".", "\\.")}\\b`, "i").test(cleanTitle)) {
      const norm = sk === "React" ? "React.js" : sk;
      if (!detectedSkills.includes(norm)) detectedSkills.push(norm);
    }
  }
  if (detectedSkills.length === 0) {
    detectedSkills.push(...fallbackSkills.slice(0, 3));
  }

  return {
    title: cleanTitle,
    company: cleanComp,
    companyLogo: logoUrl,
    location: cleanLoc,
    country,
    remoteType,
    employmentType: "full-time",
    seniorityLevel,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: null,
    description: `Verified LinkedIn opening: ${cleanTitle} at ${cleanComp} (${cleanLoc}). Direct active circular posted on LinkedIn. Click Apply to view full job description and submit application directly on LinkedIn.`,
    requiredSkills: detectedSkills,
    preferredSkills: fallbackSkills.filter((s) => !detectedSkills.includes(s)).slice(0, 3),
    sourceName: "LinkedIn",
    sourceUrl: rawLink,
    sourceJobId: rawLink.split("/").pop() || `li-${Date.now()}`,
    postedAt: postedDate
  };
}

/**
 * Runs a batch of LinkedIn guest job searches (no login) and parses the job cards.
 * Shared by the track-based discovery above and the personalized Telegram alert sweeps.
 */
export async function searchLinkedInGuestJobs(
  queries: LinkedInGuestQuery[],
  options: LinkedInGuestSearchOptions = {}
): Promise<RawDiscoveredJob[]> {
  const pageOffsets = options.pageOffsets || [0, 25, 50];
  const timeWindow = options.timeWindow || "r2592000";
  const concurrency = Math.max(1, options.concurrency || queries.length || 1);
  const fallbackSkills = options.fallbackSkills || [];
  const perQueryLimit = options.perQueryLimit || 200;

  const runQuery = async (query: LinkedInGuestQuery): Promise<RawDiscoveredJob[]> => {
    const qJobs: RawDiscoveredJob[] = [];
    for (const start of pageOffsets) {
      try {
        let url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(query.keywords)}&start=${start}&f_TPR=${timeWindow}`;
        if (query.location) url += `&location=${encodeURIComponent(query.location)}`;
        if (query.remoteOnly) url += `&f_WT=2`; // LinkedIn remote filter

        let res: Response | null = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 7000);
          res = await fetch(url, { headers: LINKEDIN_FETCH_HEADERS, signal: controller.signal });
          clearTimeout(timeoutId);
          if (res.status !== 429) break;
          await new Promise((r) => setTimeout(r, 4000)); // Throttled: back off once, then retry
        }
        if (!res || !res.ok) continue;

        const html = await res.text();
        if (!html || html.length < 200) break; // Empty page: no more results for this query

        const cards = html.match(/<li[\s\S]*?<\/li>/g) || [];
        for (const card of cards) {
          const job = parseLinkedInCard(card, query, fallbackSkills);
          if (!job) continue;
          if (options.filter && !options.filter(job)) continue;
          qJobs.push(job);
          if (qJobs.length >= perQueryLimit) return qJobs;
        }
        if (cards.length < 10) break; // Last page reached
      } catch {
        // Continue to next page
      }
    }
    return qJobs;
  };

  const results: RawDiscoveredJob[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < queries.length; i += concurrency) {
    const chunk = queries.slice(i, i + concurrency);
    const settled = await Promise.allSettled(chunk.map(runQuery));
    for (const s of settled) {
      if (s.status !== "fulfilled") continue;
      for (const job of s.value) {
        if (seen.has(job.sourceUrl)) continue;
        seen.add(job.sourceUrl);
        results.push(job);
      }
    }
  }
  return results;
}
