import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export async function fetchArbeitnowJobs(_query: string = "", limit: number = 20, track?: string): Promise<RawDiscoveredJob[]> {
  try {
    const url = "https://www.arbeitnow.com/api/job-board-api";
    const res = await fetch(url, {
      headers: {
        "Accept": "application/json"
      },
      next: { revalidate: 3600 }
    });

    if (!res.ok) {
      console.warn(`Arbeitnow fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const rawJobs = Array.isArray(data.data) ? data.data : [];
    const jobs: RawDiscoveredJob[] = [];

    for (const item of rawJobs) {
      if (!item.title || !item.company_name) continue;

      const title = item.title;
      const company = item.company_name;
      const isRemote = Boolean(item.remote);
      const tags = Array.isArray(item.tags) ? item.tags : [];
      
      const titleLower = title.toLowerCase();
      let seniority: SeniorityLevel = "mid";
      if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal")) {
        seniority = "senior";
      } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("entry")) {
        seniority = "junior";
      }

      const description = (item.description || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 6000);

      const jobObj: RawDiscoveredJob = {
        title,
        company,
        location: item.location || (isRemote ? "Remote (EU / Global)" : "Germany"),
        country: isRemote ? "Remote" : "Germany",
        remoteType: isRemote ? "remote" : ("hybrid" as RemoteType),
        employmentType: "full-time",
        seniorityLevel: seniority,
        salaryMin: seniority === "senior" ? 80000 : 55000,
        salaryMax: seniority === "senior" ? 130000 : 85000,
        salaryCurrency: "EUR",
        salaryPeriod: "yearly",
        description,
        requiredSkills: tags.slice(0, 5),
        preferredSkills: tags.slice(5, 10),
        postedAt: item.created_at ? new Date(item.created_at * 1000).toISOString() : new Date().toISOString(),
        sourceName: "Arbeitnow",
        sourceUrl: item.url || "https://www.arbeitnow.com",
        sourceJobId: item.slug || String(Math.random())
      };

      if (track && track !== "all" && !isJobInTrack(jobObj, track)) {
        continue;
      }

      jobs.push(jobObj);

      if (jobs.length >= limit) break;
    }

    return jobs;
  } catch (error) {
    console.error("Error fetching from Arbeitnow:", error);
    return [];
  }
}
