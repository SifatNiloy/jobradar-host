import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export interface WorkingNomadsFetchOptions {
  skills?: string[];
  limit?: number;
  track?: string;
}

export async function fetchWorkingNomadsJobs(options: WorkingNomadsFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  try {
    const targetLimit = Math.max(options.limit || 40, 20);

    const headers = {
      "Accept": "application/json",
      "User-Agent": "JobRadar/2.0 (Job Aggregator; contact: career@jobradar.local)"
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const res = await fetch("https://www.workingnomads.com/api/exposed_jobs/", {
      headers,
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) {
      console.warn(`Working Nomads fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const rawJobs = Array.isArray(data) ? data : [];
    const jobs: RawDiscoveredJob[] = [];
    const seenUrls = new Set<string>();

    const TECH_CATEGORIES = [
      "development", "dev", "engineering", "software", "data", "devops",
      "sysadmin", "design", "web", "mobile"
    ];

    for (const item of rawJobs) {
      if (!item.title || !item.company_name) continue;

      const title = String(item.title).trim();
      const company = String(item.company_name).trim();
      const titleLower = title.toLowerCase();
      const categoryLower = (item.category_name || "").toLowerCase();
      const url = item.url || "";

      if (seenUrls.has(url)) continue;
      if (url) seenUrls.add(url);

      // Only include tech/development categories
      const isTechCategory = TECH_CATEGORIES.some((cat) => categoryLower.includes(cat));
      const TECH_TITLE_KEYWORDS = [
        "developer", "engineer", "software", "frontend", "front-end", "backend", "back-end",
        "full stack", "fullstack", "full-stack", "web", "devops", "cloud", "data",
        "react", "node", "typescript", "python", "ai", "ml", "qa", "sre", "architect"
      ];
      const isTechTitle = TECH_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw));

      if (!isTechCategory && !isTechTitle) continue;

      // Seniority
      let seniority: SeniorityLevel = "mid";
      if (
        titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") ||
        titleLower.includes("principal") || titleLower.includes("staff")
      ) {
        seniority = "senior";
      } else if (
        titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") ||
        titleLower.includes("entry")
      ) {
        seniority = "junior";
      }

      // Description
      const description = (item.description || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 6000);

      // Location
      const locationRaw = item.location || "Remote (Worldwide)";
      let country = "Worldwide";
      if (locationRaw.toLowerCase().includes("worldwide") || locationRaw.toLowerCase().includes("anywhere")) {
        country = "Worldwide";
      } else if (locationRaw.toLowerCase().includes("us") || locationRaw.toLowerCase().includes("united states")) {
        country = "USA";
      } else if (locationRaw.toLowerCase().includes("europe") || locationRaw.toLowerCase().includes("eu")) {
        country = "Europe";
      }

      // Tags as skills
      const tags: string[] = Array.isArray(item.tags)
        ? item.tags.map((t: any) => (typeof t === "string" ? t : t.name || "").trim()).filter(Boolean)
        : [];

      // Posted date
      let postedAt = new Date().toISOString();
      if (item.pub_date) {
        const parsed = new Date(item.pub_date);
        if (!isNaN(parsed.getTime())) {
          postedAt = parsed.toISOString();
        }
      }

      const jobObj: RawDiscoveredJob = {
        title,
        company,
        location: locationRaw,
        country,
        remoteType: "remote" as RemoteType,
        employmentType: "full-time",
        seniorityLevel: seniority,
        salaryCurrency: "USD",
        salaryPeriod: "yearly",
        description: description || `${title} at ${company}. Remote position from Working Nomads.`,
        requiredSkills: tags.slice(0, 5),
        preferredSkills: tags.slice(5, 10),
        postedAt,
        sourceName: "Working Nomads",
        sourceUrl: url || "https://www.workingnomads.com/jobs",
        sourceJobId: `wn-${item.id || url.split("/").pop() || Math.random().toString(36).slice(2, 8)}`
      };

      if (options.track && options.track !== "all" && !isJobInTrack(jobObj, options.track)) {
        continue;
      }

      jobs.push(jobObj);
      if (jobs.length >= targetLimit) break;
    }

    return jobs;
  } catch (err) {
    console.error("fetchWorkingNomadsJobs error:", err);
    return [];
  }
}
