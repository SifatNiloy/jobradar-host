import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export interface ArcFetchOptions {
  skills?: string[];
  limit?: number;
  track?: string;
}

export async function fetchArcJobs(options: ArcFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  try {
    const targetLimit = Math.max(options.limit || 30, 15);
    const headers = {
      "Accept": "application/json",
      "User-Agent": "JobRadar/2.0 (Job Aggregator; contact: career@jobradar.local)"
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    // Arc.dev public search endpoint
    const url = "https://arc.dev/api/jobs/search?filter=worldwide&type=remote";
    const res = await fetch(url, { headers, signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      // Arc endpoint may require specific query or headers, fail gracefully
      return [];
    }

    const data = await res.json();
    const rawJobs = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data?.results) ? data.results : [];
    const jobs: RawDiscoveredJob[] = [];

    for (const item of rawJobs) {
      if (!item.title || !item.companyName) continue;

      const title = String(item.title).trim();
      const company = String(item.companyName).trim();
      const titleLower = title.toLowerCase();

      let seniority: SeniorityLevel = "mid";
      if (titleLower.includes("senior") || titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) {
        seniority = "senior";
      } else if (titleLower.includes("junior") || titleLower.includes("entry") || titleLower.includes("intern")) {
        seniority = "junior";
      }

      const jobObj: RawDiscoveredJob = {
        title,
        company,
        companyLogo: item.companyLogo || null,
        location: "Remote (Worldwide)",
        country: "Worldwide",
        remoteType: "remote" as RemoteType,
        employmentType: "full-time",
        seniorityLevel: seniority,
        salaryMin: item.minSalary || undefined,
        salaryMax: item.maxSalary || undefined,
        salaryCurrency: item.currency || "USD",
        salaryPeriod: "yearly",
        description: item.description || `${title} at ${company}. Remote developer opportunity on Arc.dev.`,
        requiredSkills: Array.isArray(item.skills) ? item.skills.slice(0, 5) : [],
        preferredSkills: [],
        postedAt: item.postedAt ? new Date(item.postedAt).toISOString() : new Date().toISOString(),
        sourceName: "Arc.dev",
        sourceUrl: item.url ? (item.url.startsWith("http") ? item.url : `https://arc.dev${item.url}`) : "https://arc.dev/remote-jobs",
        sourceJobId: `arc-${item.id || Math.random().toString(36).slice(2, 8)}`
      };

      if (options.track && options.track !== "all" && !isJobInTrack(jobObj, options.track)) {
        continue;
      }

      jobs.push(jobObj);
      if (jobs.length >= targetLimit) break;
    }

    return jobs;
  } catch {
    return [];
  }
}
