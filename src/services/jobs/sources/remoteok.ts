import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export async function fetchRemoteOKJobs(_query: string = "dev", limit: number = 20, track?: string): Promise<RawDiscoveredJob[]> {
  try {
    const res = await fetch("https://remoteok.com/api", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json"
      },
      next: { revalidate: 3600 }
    });

    if (!res.ok) {
      console.warn(`RemoteOK fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    // First item is legal note, skip it
    const rawJobs = data.slice(1);
    const jobs: RawDiscoveredJob[] = [];

    const techKeywords = [
      "engineer", "developer", "programmer", "architect", "frontend", "backend",
      "fullstack", "full stack", "react", "next.js", "node", "typescript", "javascript",
      "python", "software", "devops", "cloud", "mobile", "ios", "android", "data"
    ];

    for (const item of rawJobs) {
      if (!item.position || !item.company) continue;

      const title = item.position;
      const company = item.company;
      const description = item.description || "";
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const titleLower = title.toLowerCase();

      // Only allow tech & software engineering jobs
      const isTech = techKeywords.some((k) => titleLower.includes(k) || tags.some((t: string) => t.toLowerCase().includes(k)));
      if (!isTech) continue;

      // Determine seniority
      let seniority: SeniorityLevel = "mid";
      if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) {
        seniority = "senior";
      } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern")) {
        seniority = "junior";
      }

      // Format clean skills from tags
      const cleanSkills = tags
        .map((t: string) => t.trim())
        .filter((t: string) => t.length > 1 && !["dev", "remote", "engineer", "software", "tech", "full time"].includes(t.toLowerCase()));

      const jobObj: RawDiscoveredJob = {
        title,
        company,
        companyLogo: item.company_logo || item.logo || null,
        location: item.location || "Remote (Worldwide)",
        country: item.location?.includes("US") ? "USA" : "Remote",
        remoteType: "remote" as RemoteType,
        employmentType: "full-time",
        seniorityLevel: seniority,
        salaryMin: item.salary_min ? Number(item.salary_min) : (seniority === "senior" ? 100000 : 70000),
        salaryMax: item.salary_max ? Number(item.salary_max) : (seniority === "senior" ? 160000 : 115000),
        salaryCurrency: "USD",
        salaryPeriod: "yearly",
        description: description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500),
        requiredSkills: cleanSkills.slice(0, 5),
        preferredSkills: cleanSkills.slice(5, 10),
        postedAt: item.date ? new Date(item.date).toISOString() : new Date().toISOString(),
        sourceName: "RemoteOK",
        sourceUrl: item.url || `https://remoteok.com/remote-jobs/${item.id}`,
        sourceJobId: String(item.id || item.slug || Math.random())
      };

      if (track && track !== "all" && !isJobInTrack(jobObj, track)) {
        continue;
      }

      jobs.push(jobObj);

      if (jobs.length >= limit) break;
    }

    return jobs;
  } catch (error) {
    console.error("Error fetching from RemoteOK:", error);
    return [];
  }
}
