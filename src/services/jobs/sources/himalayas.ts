import { EmploymentType, RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

function parseEmploymentType(raw?: any): EmploymentType {
  if (!raw) return "full-time";
  const str = String(raw).toLowerCase();
  if (str.includes("contract")) return "contract";
  if (str.includes("part")) return "part-time";
  if (str.includes("freelance")) return "freelance";
  if (str.includes("intern")) return "internship";
  return "full-time";
}

export interface HimalayasFetchOptions {
  skills?: string[];
  limit?: number;
  track?: string;
}

export async function fetchHimalayasJobs(options: HimalayasFetchOptions = {}): Promise<RawDiscoveredJob[]> {
  try {
    const targetLimit = Math.max(options.limit || 40, 20);
    const pagesToFetch = Math.min(Math.ceil(targetLimit / 20), 3); // fetch up to 3 pages (60 jobs)
    const offsets = Array.from({ length: pagesToFetch }, (_, i) => i * 20);

    const headers = {
      "Accept": "application/json",
      "User-Agent": "JobRadar/2.0 (Job Aggregator; contact: career@jobradar.local)"
    };

    const fetchPromises = offsets.map(async (offset) => {
      try {
        const url = `https://himalayas.app/jobs/api?limit=20&offset=${offset}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);

        const res = await fetch(url, { headers, signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data.jobs) ? data.jobs : [];
      } catch (err) {
        console.warn(`Himalayas offset ${offset} failed:`, err);
        return [];
      }
    });

    const pageResults = await Promise.all(fetchPromises);
    const allRaw = pageResults.flat();
    const jobs: RawDiscoveredJob[] = [];
    const seenGuids = new Set<string>();

    for (const item of allRaw) {
      if (!item.title || !item.companyName) continue;
      const guid = item.guid || item.applicationLink || `${item.companyName}-${item.title}`;
      if (seenGuids.has(guid)) continue;
      seenGuids.add(guid);

      const title = String(item.title).trim();
      const titleLower = title.toLowerCase();

      // Only include engineering / developer / tech roles
      const TECH_KEYWORDS = [
        "developer", "engineer", "software", "frontend", "front-end", "backend", "back-end",
        "full stack", "fullstack", "full-stack", "web", "architect", "devops", "cloud",
        "react", "node", "typescript", "javascript", "python", "data", "ai", "ml", "qa", "sre"
      ];
      const isTechRole = TECH_KEYWORDS.some((kw) => titleLower.includes(kw));
      if (!isTechRole) continue;

      let seniority: SeniorityLevel = "mid";
      const itemSeniority = Array.isArray(item.seniority) ? item.seniority.join(" ").toLowerCase() : "";
      if (
        titleLower.includes("senior") || titleLower.includes("sr.") || titleLower.includes("lead") ||
        titleLower.includes("principal") || titleLower.includes("staff") || itemSeniority.includes("senior")
      ) {
        seniority = "senior";
      } else if (
        titleLower.includes("junior") || titleLower.includes("jr.") || titleLower.includes("intern") ||
        titleLower.includes("entry") || itemSeniority.includes("entry") || itemSeniority.includes("junior")
      ) {
        seniority = "junior";
      }

      // Clean HTML from description
      const rawHtml = item.description || item.excerpt || "";
      const description = rawHtml
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 6000);

      // Extract skills from categories or title
      const rawCategories: string[] = Array.isArray(item.categories) ? item.categories : [];
      const extractedSkills = rawCategories
        .map((c) => c.replace(/-/g, " ").trim())
        .filter((c) => c.length > 1 && !c.toLowerCase().includes("manager") && !c.toLowerCase().includes("director"));

      // Location & Country
      const locRestrictions = Array.isArray(item.locationRestrictions) ? item.locationRestrictions : [];
      let location = "Remote (Worldwide)";
      let country = "Worldwide";
      if (locRestrictions.length > 0) {
        const firstLoc = locRestrictions[0];
        if (firstLoc.toLowerCase().includes("worldwide") || firstLoc.toLowerCase().includes("anywhere")) {
          location = "Remote (Worldwide)";
          country = "Worldwide";
        } else {
          location = locRestrictions.join(", ");
          country = firstLoc;
        }
      }

      // Posted Date
      let postedAt = new Date().toISOString();
      if (item.pubDate) {
        const ms = typeof item.pubDate === "number" ? item.pubDate * 1000 : new Date(item.pubDate).getTime();
        if (!isNaN(ms)) {
          postedAt = new Date(ms).toISOString();
        }
      }

      const jobObj: RawDiscoveredJob = {
        title,
        company: String(item.companyName).trim(),
        companyLogo: item.companyLogo || null,
        location,
        country,
        remoteType: "remote" as RemoteType,
        employmentType: parseEmploymentType(item.employmentType),
        seniorityLevel: seniority,
        salaryMin: typeof item.minSalary === "number" ? item.minSalary : undefined,
        salaryMax: typeof item.maxSalary === "number" ? item.maxSalary : undefined,
        salaryCurrency: item.currency || "USD",
        salaryPeriod: (item.salaryPeriod as any) || "yearly",
        description: description || `Live remote tech opportunity at ${item.companyName}. Apply directly through Himalayas.`,
        requiredSkills: extractedSkills.slice(0, 5),
        preferredSkills: extractedSkills.slice(5, 10),
        postedAt,
        sourceName: "Himalayas",
        sourceUrl: item.applicationLink || item.guid || "https://himalayas.app",
        sourceJobId: `himalayas-${item.companySlug || "job"}-${Math.abs(item.pubDate || Date.now())}`
      };

      if (options.track && options.track !== "all" && !isJobInTrack(jobObj, options.track)) {
        continue;
      }

      jobs.push(jobObj);

      if (jobs.length >= targetLimit) break;
    }

    return jobs;
  } catch (err) {
    console.error("fetchHimalayasJobs error:", err);
    return [];
  }
}
