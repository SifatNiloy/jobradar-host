import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export interface JobicyFetchOptions {
  tag?: string;
  skills?: string[];
  limit?: number;
  track?: string;
}

export async function fetchJobicyJobs(tagOrOptions: string | JobicyFetchOptions = "dev", limitArg: number = 30): Promise<RawDiscoveredJob[]> {
  try {
    const options: JobicyFetchOptions = typeof tagOrOptions === "string"
      ? { tag: tagOrOptions, limit: limitArg }
      : tagOrOptions;

    const limit = Math.max(options.limit || 30, 20);
    const primaryTag = options.tag || "dev";

    // Build tags to query: primaryTag + candidate skills if relevant
    const tagsToQuery = [primaryTag];
    if (options.skills && options.skills.length > 0) {
      for (const s of options.skills.slice(0, 3)) {
        const cleaned = s.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (["react", "nodejs", "javascript", "python", "fullstack", "frontend", "backend"].includes(cleaned)) {
          if (!tagsToQuery.includes(cleaned)) {
            tagsToQuery.push(cleaned);
          }
        }
      }
    }

    const seenIds = new Set<string>();
    const allJobs: RawDiscoveredJob[] = [];

    for (const t of tagsToQuery.slice(0, 2)) {
      try {
        const url = `https://jobicy.com/api/v2/remote-jobs?count=${Math.min(limit, 50)}&tag=${encodeURIComponent(t)}`;
        const res = await fetch(url, {
          headers: { "Accept": "application/json" },
          next: { revalidate: 3600 }
        });

        if (!res.ok) continue;

        const data = await res.json();
        const rawJobs = Array.isArray(data.jobs) ? data.jobs : [];

        for (const item of rawJobs) {
          if (!item.jobTitle || !item.companyName) continue;
          const jobId = String(item.id || item.url || "");
          if (seenIds.has(jobId)) continue;
          seenIds.add(jobId);

          const title = String(item.jobTitle).trim();
          const company = String(item.companyName).trim();
          const titleLower = title.toLowerCase();

          let seniority: SeniorityLevel = "mid";
          if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal")) {
            seniority = "senior";
          } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern")) {
            seniority = "junior";
          }

          const description = (item.jobDescription || item.jobExcerpt || "")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 6000);
          const skills = (item.jobTechStack || item.jobIndustry || []).toString().split(",").map((s: string) => s.trim()).filter(Boolean);

          const jobObj: RawDiscoveredJob = {
            title,
            company,
            companyLogo: item.companyLogo || null,
            location: item.jobGeo || "Remote",
            country: item.jobGeo?.includes("USA") ? "USA" : "Remote",
            remoteType: "remote" as RemoteType,
            employmentType: "full-time",
            seniorityLevel: seniority,
            salaryMin: item.annualSalaryMin ? Number(item.annualSalaryMin) : undefined,
            salaryMax: item.annualSalaryMax ? Number(item.annualSalaryMax) : undefined,
            salaryCurrency: item.salaryCurrency || "USD",
            salaryPeriod: "yearly",
            description,
            requiredSkills: skills.slice(0, 5),
            preferredSkills: skills.slice(5, 10),
            postedAt: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
            sourceName: "Jobicy",
            sourceUrl: item.url || "https://jobicy.com",
            sourceJobId: jobId || String(Math.random())
          };

          if (options.track && options.track !== "all" && !isJobInTrack(jobObj, options.track)) {
            continue;
          }

          allJobs.push(jobObj);

          if (allJobs.length >= limit) break;
        }
      } catch (e) {
        console.warn(`Jobicy tag ${t} query error:`, e);
      }
      if (allJobs.length >= limit) break;
    }

    return allJobs;
  } catch (error) {
    console.error("Error fetching from Jobicy:", error);
    return [];
  }
}
