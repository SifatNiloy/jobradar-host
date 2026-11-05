import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export async function fetchRemotiveJobs(_query: string = "software", limit: number = 20, track?: string): Promise<RawDiscoveredJob[]> {
  try {
    const url = `https://remotive.com/api/remote-jobs?category=software-dev&limit=${limit * 2}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json"
      },
      next: { revalidate: 3600 }
    });

    if (!res.ok) {
      console.warn(`Remotive fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const rawJobs = Array.isArray(data.jobs) ? data.jobs : [];
    const jobs: RawDiscoveredJob[] = [];

    for (const item of rawJobs) {
      if (!item.title || !item.company_name) continue;

      const title = item.title;
      const company = item.company_name;
      const titleLower = title.toLowerCase();
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const description = (item.description || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1500);

      // Determine seniority
      let seniority: SeniorityLevel = "mid";
      if (titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) {
        seniority = "senior";
      } else if (titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") || titleLower.includes("associate")) {
        seniority = "junior";
      }

      // Location parsing
      const geo = item.candidate_required_location || "Worldwide / Remote";
      let country = "Remote";
      if (geo.toLowerCase().includes("usa") || geo.toLowerCase().includes("united states") || geo.toLowerCase().includes("us")) {
        country = "USA";
      } else if (geo.toLowerCase().includes("uk") || geo.toLowerCase().includes("united kingdom")) {
        country = "United Kingdom";
      } else if (geo.toLowerCase().includes("germany") || geo.toLowerCase().includes("europe")) {
        country = "Germany";
      } else if (geo.toLowerCase().includes("canada")) {
        country = "Canada";
      } else if (geo.toLowerCase().includes("worldwide") || geo.toLowerCase().includes("anywhere")) {
        country = "Worldwide";
      }

      // Extract skills from tags & title
      const cleanSkills = tags
        .map((t: string) => t.trim())
        .filter((t: string) => t.length > 1 && !["full time", "remote", "developer", "engineer"].includes(t.toLowerCase()));

      const jobObj: RawDiscoveredJob = {
        title,
        company,
        companyLogo: item.company_logo || null,
        location: geo,
        country,
        remoteType: "remote" as RemoteType,
        employmentType: item.job_type === "contract" ? "contract" : "full-time",
        seniorityLevel: seniority,
        salaryMin: item.salary ? parseSalaryMin(item.salary) : (seniority === "senior" ? 110000 : 75000),
        salaryMax: item.salary ? parseSalaryMax(item.salary) : (seniority === "senior" ? 170000 : 120000),
        salaryCurrency: "USD",
        salaryPeriod: "yearly",
        description: description || `${title} at ${company}. Open for remote engineers.`,
        requiredSkills: cleanSkills.slice(0, 5),
        preferredSkills: cleanSkills.slice(5, 10),
        postedAt: item.publication_date ? new Date(item.publication_date).toISOString() : new Date().toISOString(),
        sourceName: "Remotive",
        sourceUrl: item.url || "https://remotive.com",
        sourceJobId: String(item.id || Math.random())
      };

      if (track && track !== "all" && !isJobInTrack(jobObj, track)) {
        continue;
      }

      jobs.push(jobObj);

      if (jobs.length >= limit) break;
    }

    return jobs;
  } catch (error) {
    console.error("Error fetching from Remotive:", error);
    return [];
  }
}

function parseSalaryMin(salaryStr: string): number | undefined {
  const match = salaryStr.match(/\$?(\d{1,3}(?:,\d{3})*|\d+)(?:k)?/i);
  if (!match) return undefined;
  let val = parseInt(match[1].replace(/,/g, ""), 10);
  if (salaryStr.toLowerCase().includes("k") && val < 1000) val *= 1000;
  return val > 10000 ? val : undefined;
}

function parseSalaryMax(salaryStr: string): number | undefined {
  const matches = [...salaryStr.matchAll(/\$?(\d{1,3}(?:,\d{3})*|\d+)(?:k)?/gi)];
  if (matches.length < 2) return undefined;
  let val = parseInt(matches[1][1].replace(/,/g, ""), 10);
  if (salaryStr.toLowerCase().includes("k") && val < 1000) val *= 1000;
  return val > 10000 ? val : undefined;
}
