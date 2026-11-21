import { EmploymentType, RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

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

export async function fetchBDJobs(options: BDJobsFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  const track = options.track || "all";
  const limit = Math.max(options.limit || 40, 20);
  const keywords = TRACK_KEYWORDS[track] || TRACK_KEYWORDS.all;

  const jobs: RawDiscoveredJob[] = [];
  const seenIds = new Set<string>();

  // Fetch parallel queries (query top 8 keywords per track for comprehensive discovery)
  const targetKeywords = keywords.slice(0, 8);

  const fetchPromises = targetKeywords.map(async (kw) => {
    try {
      const url = `https://gateway.bdjobs.com/recruitment-account-test/api/JobSearch/GetJobSearch?isPro=1&rpp=25&pg=1&keyword=${encodeURIComponent(
        kw
      )}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.data) ? (data.data as BDJobsApiItem[]) : [];
    } catch (err) {
      console.warn(`[BDJobs Scraper] Keyword "${kw}" query failed:`, err);
      return [];
    }
  });

  const queryResults = await Promise.allSettled(fetchPromises);
  const allItems: BDJobsApiItem[] = [];

  for (const r of queryResults) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      allItems.push(...r.value);
    }
  }

  for (const item of allItems) {
    if (!item.Jobid || !item.jobTitle || !item.companyName) continue;
    if (seenIds.has(item.Jobid)) continue;
    seenIds.add(item.Jobid);

    const title = item.jobTitle.trim();
    const company = item.companyName.trim();
    const expMin = parseExperienceMin(item.experience);

    // Filter out jobs explicitly requiring > 4 years experience at source
    if (expMin !== null && expMin > 4) {
      continue;
    }

    // Clean description / requirements
    const rawDesc = [item.jobDescription, item.jobContext].filter(Boolean).join("\n\n");
    const cleanDesc = rawDesc
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const desc = cleanDesc.length > 50
      ? cleanDesc
      : `Verified tech position at ${company}. Experience requirement: ${item.experience || "Not specified"}. Location: ${item.location || "Dhaka"}. Apply directly on Bdjobs.`;

    // Location & Workplace
    const isRemote = (item.WorkPlace || "").toLowerCase().includes("remote");
    const locText = item.location ? `${item.location}, Bangladesh` : "Dhaka, Bangladesh";

    // Salary parsing (BDT)
    let salaryMin: number | undefined;
    let salaryMax: number | undefined;
    if (item.Salary?.MinSalary && item.Salary.MinSalary > 0) {
      salaryMin = item.Salary.MinSalary;
    }
    if (item.Salary?.MaxSalary && item.Salary.MaxSalary > 0) {
      salaryMax = item.Salary.MaxSalary;
    }

    const jobObj: RawDiscoveredJob = {
      title,
      company,
      companyLogo: item.logoUrl || null,
      location: locText,
      country: "Bangladesh",
      remoteType: isRemote ? ("remote" as RemoteType) : ("onsite" as RemoteType),
      employmentType: parseEmploymentType(item.JobType),
      seniorityLevel: parseSeniority(title, expMin),
      salaryMin,
      salaryMax,
      salaryCurrency: salaryMin || salaryMax ? "BDT" : undefined,
      salaryPeriod: "monthly",
      description: desc,
      experienceMin: expMin,
      postedAt: item.publishDate ? new Date(item.publishDate).toISOString() : new Date().toISOString(),
      sourceName: "Bdjobs",
      sourceUrl: `https://jobs.bdjobs.com/jobdetails.asp?id=${item.Jobid}`,
      sourceJobId: `bdjobs-${item.Jobid}`
    };

    // Verify track relevance
    if (track !== "all" && !isJobInTrack(jobObj, track)) {
      continue;
    }

    jobs.push(jobObj);
    if (jobs.length >= limit) break;
  }

  return jobs;
}
