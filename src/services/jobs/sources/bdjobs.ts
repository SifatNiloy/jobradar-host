import { EmploymentType, RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";
import { ALERT_CANDIDATE } from "../../alert/candidate_profile";

export interface BDJobsFetchOptions {
  skills?: string[];
  track?: string;
  limit?: number;
}

interface BDJobsApiItem {
  Jobid: string;
  jobTitle: string;
  companyName: string;
  publishDate?: string;
  deadline?: string;
  deadlineDB?: string;
  location?: string;
  jobDescription?: string;
  jobContext?: string;
  eduRec?: string;
  experience?: string;
  JobType?: string;
  WorkPlace?: string;
  Salary?: {
    MinSalary?: number;
    MaxSalary?: number;
    SalaryRange?: string | null;
  };
  Cat_id?: number;
  logoUrl?: string;
}

/** The public page of a Bdjobs posting. */
function bdjobsJobUrl(id: string): string {
  return `https://bdjobs.com/h/details/${id}`;
}

/** Bdjobs retired jobdetails.asp (it returns 404), so old-style links found elsewhere are rewritten. */
export function toWorkingBdjobsUrl(url: string): string {
  const m = url.match(/bdjobs\.com\/jobdetails(?:\.asp)?\/?\?(?:[^#]*&)?id=(\d+)/i);
  return m ? bdjobsJobUrl(m[1]) : url;
}

function parseExperienceMin(expStr?: string | null): number | null {
  if (!expStr || expStr.toLowerCase() === "na") return 0;
  const lower = expStr.toLowerCase();

  // Pattern: "At least 5 years", "At least 3 years"
  const atLeastMatch = lower.match(/at least\s*(\d+)/i);
  if (atLeastMatch) return parseInt(atLeastMatch[1], 10);

  // Pattern: "2 to 5 years", "1 to 3 years"
  const rangeMatch = lower.match(/(\d+)\s*(?:to|-)\s*(\d+)/i);
  if (rangeMatch) return parseInt(rangeMatch[1], 10);

  // Pattern: "3+ years"
  const plusMatch = lower.match(/(\d+)\+/);
  if (plusMatch) return parseInt(plusMatch[1], 10);

  return null;
}

function parseEmploymentType(jobType?: string): EmploymentType {
  const t = (jobType || "").toLowerCase();
  if (t.includes("part")) return "part-time";
  if (t.includes("contract")) return "contract";
  if (t.includes("intern")) return "internship";
  return "full-time";
}

function parseSeniority(title: string, expMin: number | null): SeniorityLevel {
  const t = title.toLowerCase();
  if (t.includes("intern")) return "intern";
  if (t.includes("junior") || t.includes("associate") || t.includes("trainee") || (expMin !== null && expMin <= 2)) {
    return "junior";
  }
  if (t.includes("senior") || t.includes("lead") || t.includes("principal") || (expMin !== null && expMin >= 5)) {
    return "senior";
  }
  return "mid";
}

const TRACK_KEYWORDS: Record<string, string[]> = {
  software_engineering: [
    "software engineer",
    "web developer",
    "full stack",
    "backend developer",
    "frontend developer",
    "software developer",
    "react",
    "next.js",
    "node.js",
    "mern",
    "laravel",
    "spring boot",
    "python developer",
    "django",
    "fastapi",
    "flutter",
    "mobile developer",
    "junior developer"
  ],
  ai_engineering: [
    "ai engineer",
    "machine learning",
    "deep learning",
    "artificial intelligence",
    "llm",
    "generative ai",
    "ai developer",
    "ai backend"
  ],
  data_engineering: [
    "data engineer",
    "etl developer",
    "big data",
    "database engineer",
    "sql developer",
    "bi developer"
  ],
  machine_learning: [
    "machine learning",
    "data scientist",
    "ai researcher",
    "deep learning",
    "nlp"
  ],
  all: [
    "software engineer",
    "web developer",
    "full stack",
    "backend developer",
    "frontend developer",
    "ai engineer",
    "machine learning",
    "data engineer",
    "react",
    "laravel",
    "spring boot",
    "python",
    "flutter",
    "mern"
  ]
};

const BDJOBS_SEARCH_ENDPOINT = "https://gateway.bdjobs.com/recruitment-account-test/api/JobSearch/GetJobSearch";

function cleanBdjobsHtml(raw: string): string {
  return raw
    .replace(/<\/(?:li|p)>/gi, "; ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/`/g, "'")
    .replace(/\s*;\s*(?:;\s*)+/g, "; ")
    .replace(/\s+/g, " ")
    .trim();
}

async function queryBdjobsSearch(params: Record<string, string | number>): Promise<{ items: BDJobsApiItem[]; total: number }> {
  const qs = new URLSearchParams({ isPro: "1", ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${BDJOBS_SEARCH_ENDPOINT}?${qs.toString()}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      },
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (!res.ok) return { items: [], total: 0 };
    const data = await res.json();
    const items = Array.isArray(data.data) ? (data.data as BDJobsApiItem[]) : [];
    const total = Number(data?.common?.total_records_found) || items.length;
    return { items, total };
  } catch (err) {
    console.warn(`[BDJobs Scraper] Query ${qs.toString()} failed:`, err instanceof Error ? err.message : err);
    return { items: [], total: 0 };
  }
}

/**
 * Converts a Bdjobs API item into a RawDiscoveredJob. The description carries the
 * education requirements, experience and deadline so downstream eligibility checks
 * (CGPA cut-offs, degree restrictions, seniority) can see them.
 */
function mapBdjobsItem(item: BDJobsApiItem): RawDiscoveredJob | null {
  if (!item.Jobid || !item.jobTitle || !item.companyName) return null;

  const title = item.jobTitle.trim();
  const company = item.companyName.trim();
  const expMin = parseExperienceMin(item.experience);

  const eduText = item.eduRec ? cleanBdjobsHtml(item.eduRec) : "";
  const bodyText = cleanBdjobsHtml([item.jobDescription, item.jobContext].filter(Boolean).join("\n\n"));
  const deadline = item.deadlineDB ? item.deadlineDB.slice(0, 10) : null;

  const parts: string[] = [];
  if (bodyText.length > 30 && bodyText !== eduText) parts.push(bodyText);
  if (eduText) parts.push(`Educational Requirements: ${eduText}`);
  parts.push(`Experience Requirements: ${item.experience && item.experience !== "NA" ? item.experience : "Not specified (freshers may apply)"}`);
  parts.push(`Location: ${item.location || "Dhaka"}`);
  if (deadline) parts.push(`Application Deadline: ${deadline}`);
  const desc = parts.join("\n");

  // Location & Workplace
  // WorkPlace is "Office", "Home" or "Office,Home"
  const workPlace = (item.WorkPlace || "").toLowerCase();
  const atHome = /home|remote/.test(workPlace);
  const remoteType: RemoteType = !atHome ? "onsite" : workPlace.includes("office") ? "hybrid" : "remote";
  const locText = item.location ? `${item.location}, Bangladesh` : "Dhaka, Bangladesh";

  // Salary parsing (BDT)
  const salaryMin = item.Salary?.MinSalary && item.Salary.MinSalary > 0 ? item.Salary.MinSalary : undefined;
  const salaryMax = item.Salary?.MaxSalary && item.Salary.MaxSalary > 0 ? item.Salary.MaxSalary : undefined;

  return {
    title,
    company,
    companyLogo: item.logoUrl || null,
    location: locText,
    country: "Bangladesh",
    remoteType,
    employmentType: parseEmploymentType(item.JobType),
    seniorityLevel: parseSeniority(title, expMin),
    salaryMin,
    salaryMax,
    salaryCurrency: salaryMin || salaryMax ? "BDT" : undefined,
    salaryPeriod: "monthly",
    description: desc,
    experienceMin: expMin,
    postedAt: item.publishDate ? new Date(item.publishDate).toISOString() : new Date().toISOString(),
    deadline,
    sourceName: "Bdjobs",
    sourceUrl: bdjobsJobUrl(item.Jobid),
    sourceJobId: `bdjobs-${item.Jobid}`
  };
}

export async function fetchBDJobs(options: BDJobsFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  const track = options.track || "all";
  const limit = Math.max(options.limit || 40, 20);
  const keywords = TRACK_KEYWORDS[track] || TRACK_KEYWORDS.all;

  const jobs: RawDiscoveredJob[] = [];
  const seenIds = new Set<string>();

  // Fetch parallel queries (query top 8 keywords per track for comprehensive discovery)
  const targetKeywords = keywords.slice(0, 8);
  const queryResults = await Promise.allSettled(
    targetKeywords.map((kw) => queryBdjobsSearch({ rpp: 25, pg: 1, keyword: kw }))
  );
  const allItems: BDJobsApiItem[] = [];
  for (const r of queryResults) {
    if (r.status === "fulfilled") allItems.push(...r.value.items);
  }

  for (const item of allItems) {
    if (!item.Jobid || seenIds.has(item.Jobid)) continue;
    seenIds.add(item.Jobid);

    const jobObj = mapBdjobsItem(item);
    if (!jobObj) continue;

    // Filter out jobs explicitly requiring 4 or more years of experience at source
    if (jobObj.experienceMin !== null && jobObj.experienceMin !== undefined && jobObj.experienceMin > ALERT_CANDIDATE.maxRequiredExperienceYears) {
      continue;
    }

    // Verify track relevance
    if (track !== "all" && !isJobInTrack(jobObj, track)) {
      continue;
    }

    jobs.push(jobObj);
    if (jobs.length >= limit) break;
  }

  return jobs;
}

export interface BDJobsSweepOptions {
  /** Bdjobs functional category ids to sweep completely (e.g. 2 = Bank/NBFI, 4 = Education, 8 = IT & Telecom). */
  categories?: number[];
  /** Free-text keyword searches across all categories. */
  keywords?: string[];
  /** Keep only jobs published within this many days. */
  sinceDays?: number;
  /** Safety cap on pages fetched per category (100 jobs per page). */
  maxPagesPerCategory?: number;
}

export interface BDJobsSweepResult {
  job: RawDiscoveredJob;
  /** Bdjobs functional category the job was found under (null for keyword hits). */
  categoryId: number | null;
}

/**
 * Exhaustive sweep of whole Bdjobs categories plus keyword searches.
 * Unlike fetchBDJobs this applies no track filter: every recent job is returned so the
 * caller can classify it against the candidate's own interests.
 */
export async function fetchBDJobsSweep(options: BDJobsSweepOptions = {}): Promise<BDJobsSweepResult[]> {
  const categories = options.categories || [];
  const keywords = options.keywords || [];
  const sinceMs = Date.now() - (options.sinceDays ?? 14) * 24 * 60 * 60 * 1000;
  const maxPages = Math.max(1, options.maxPagesPerCategory ?? 5);
  const RPP = 100;

  const collected: Array<{ item: BDJobsApiItem; categoryId: number | null }> = [];

  // 1. Category sweeps (first page tells us how many pages exist)
  await Promise.allSettled(
    categories.map(async (cat) => {
      const first = await queryBdjobsSearch({ rpp: RPP, pg: 1, category: cat });
      collected.push(...first.items.map((item) => ({ item, categoryId: cat })));
      const pages = Math.min(maxPages, Math.ceil(first.total / RPP));
      for (let pg = 2; pg <= pages; pg++) {
        const next = await queryBdjobsSearch({ rpp: RPP, pg, category: cat });
        if (next.items.length === 0) break;
        collected.push(...next.items.map((item) => ({ item, categoryId: cat })));
      }
    })
  );

  // 2. Keyword searches (cross-category)
  for (let i = 0; i < keywords.length; i += 6) {
    const chunk = keywords.slice(i, i + 6);
    const settled = await Promise.allSettled(chunk.map((kw) => queryBdjobsSearch({ rpp: RPP, pg: 1, keyword: kw })));
    for (const s of settled) {
      if (s.status === "fulfilled") collected.push(...s.value.items.map((item) => ({ item, categoryId: null })));
    }
  }

  const results: BDJobsSweepResult[] = [];
  const seen = new Map<string, BDJobsSweepResult>();
  for (const { item, categoryId } of collected) {
    if (!item.Jobid) continue;
    const existing = seen.get(item.Jobid);
    if (existing) {
      // Prefer the category-sweep hit, it carries the functional category hint
      if (existing.categoryId === null && categoryId !== null) existing.categoryId = categoryId;
      continue;
    }
    if (item.publishDate) {
      const published = new Date(item.publishDate).getTime();
      if (!isNaN(published) && published < sinceMs) continue;
    }
    if (item.deadlineDB) {
      const deadline = new Date(item.deadlineDB).getTime();
      if (!isNaN(deadline) && deadline < Date.now() - 24 * 60 * 60 * 1000) continue; // Deadline already passed
    }
    const job = mapBdjobsItem(item);
    if (!job) continue;
    const entry = { job, categoryId };
    seen.set(item.Jobid, entry);
    results.push(entry);
  }

  console.log(`[BDJobs Sweep] ${results.length} recent jobs from ${categories.length} categories + ${keywords.length} keyword searches.`);
  return results;
}
