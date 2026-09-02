import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";

export async function fetchJobicyJobs(tag: string = "dev", limit: number = 20): Promise<RawDiscoveredJob[]> {
  try {
    const url = `https://jobicy.com/api/v2/remote-jobs?count=${limit}&tag=${encodeURIComponent(tag)}`;
    const res = await fetch(url, {
      headers: { "Accept": "application/json" },
      next: { revalidate: 3600 }
    });

    if (!res.ok) {
      console.warn(`Jobicy fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const rawJobs = Array.isArray(data.jobs) ? data.jobs : [];
    const jobs: RawDiscoveredJob[] = [];

    for (const item of rawJobs) {
      if (!item.jobTitle || !item.companyName) continue;

      const title = item.jobTitle;
      const company = item.companyName;
      const titleLower = title.toLowerCase();

      let seniority: SeniorityLevel = "mid";
      if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal")) {
        seniority = "senior";
      } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern")) {
        seniority = "junior";
      }

      const description = (item.jobDescription || item.jobExcerpt || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500);
      const skills = (item.jobTechStack || item.jobIndustry || []).toString().split(",").map((s: string) => s.trim()).filter(Boolean);

      jobs.push({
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
        sourceJobId: String(item.id || Math.random())
      });

      if (jobs.length >= limit) break;
    }

    return jobs;
  } catch (error) {
    console.error("Error fetching from Jobicy:", error);
    return [];
  }
}
