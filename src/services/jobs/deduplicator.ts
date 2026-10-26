import { Job } from "@/types/job";

function cleanUrl(url: string): string {
  try {
    const parsed = new URL(url);
    // Strip common tracking and session query parameters
    const searchParams = new URLSearchParams(parsed.search);
    for (const key of Array.from(searchParams.keys())) {
      if (
        key.startsWith("utm_") ||
        key === "ref" ||
        key === "source" ||
        key === "tracking" ||
        key === "f_TPR" ||
        key === "origin"
      ) {
        searchParams.delete(key);
      }
    }
    const cleanSearch = searchParams.toString();
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.protocol}//${parsed.host}${cleanPath}${cleanSearch ? `?${cleanSearch}` : ""}`.toLowerCase();
  } catch {
    return url.split("?")[0].replace(/\/+$/, "").toLowerCase();
  }
}

function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|technologies|technology|solutions|software|group)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function normalizeTitle(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b(senior|sr|junior|jr|lead|principal|staff|remote|hybrid|full time|full-time)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function deduplicateJobs(jobs: Job[], existingJobs: Job[] = []): { uniqueJobs: Job[]; updatedExisting: Job[] } {
  const allExisting = [...existingJobs];
  const uniqueNew: Job[] = [];

  // Index existing jobs for fast O(1) lookups
  const seenUrls = new Set<string>();
  const seenJobIds = new Set<string>();

  for (const ex of allExisting) {
    if (ex.sourceUrl) seenUrls.add(cleanUrl(ex.sourceUrl));
    if (ex.sourceJobId) seenJobIds.add(ex.sourceJobId);
    if (ex.allSources) {
      for (const s of ex.allSources) {
        if (s.sourceUrl) seenUrls.add(cleanUrl(s.sourceUrl));
      }
    }
  }

  for (const job of jobs) {
    const jobCleanUrl = cleanUrl(job.sourceUrl);
    const normTitle = normalizeText(job.title);
    const coreTitle = normalizeTitle(job.title);
    const normCompany = normalizeText(job.company);

    // Look for duplicate in existing or newly added jobs
    const matchIndex = allExisting.findIndex((ex) => {
      // 1. Same source URL (canonicalized)
      if (cleanUrl(ex.sourceUrl) === jobCleanUrl) return true;

      // 2. Same sourceJobId if defined
      if (ex.sourceJobId && job.sourceJobId && ex.sourceJobId === job.sourceJobId) return true;

      // 3. Same normalized company and title
      const exCompany = normalizeText(ex.company);
      const exTitle = normalizeText(ex.title);
      const exCoreTitle = normalizeTitle(ex.title);

      if (normCompany.length > 2 && normCompany === exCompany) {
        // Exact normalized title match
        if (normTitle.length > 3 && (normTitle === exTitle || normTitle.includes(exTitle) || exTitle.includes(normTitle))) {
          return true;
        }
        // Core title overlap (e.g. "Full Stack Developer" matches "Senior Full Stack Developer")
        if (coreTitle.length > 4 && exCoreTitle.length > 4 && (coreTitle === exCoreTitle || coreTitle.includes(exCoreTitle) || exCoreTitle.includes(coreTitle))) {
          return true;
        }
      }

      return false;
    });

    if (matchIndex !== -1) {
      // Merge source information into canonical existing job
      const existing = allExisting[matchIndex];
      const sourceExists = existing.allSources?.some((s) => s.sourceName === job.sourceName || cleanUrl(s.sourceUrl) === jobCleanUrl);
      if (!sourceExists) {
        existing.allSources = [
          ...(existing.allSources || []),
          {
            sourceName: job.sourceName,
            sourceUrl: job.sourceUrl,
            discoveredAt: job.discoveredAt
          }
        ];
      }

      // If existing job lacks salary info and incoming job has it, enrich it
      if (!existing.salaryMin && job.salaryMin) {
        existing.salaryMin = job.salaryMin;
        existing.salaryMax = job.salaryMax;
        existing.salaryCurrency = job.salaryCurrency;
        existing.salaryPeriod = job.salaryPeriod;
      }

      // If existing job description is short/stub and incoming has detailed description, enrich it
      if (existing.description.length < 200 && job.description.length > existing.description.length) {
        existing.description = job.description;
      }

      // Update freshness timestamp
      existing.lastCheckedAt = new Date().toISOString();
      if (existing.status === "EXPIRED" || existing.status === "STALE") {
        existing.status = "ACTIVE";
      }
    } else {
      allExisting.push(job);
      uniqueNew.push(job);
      seenUrls.add(jobCleanUrl);
      if (job.sourceJobId) seenJobIds.add(job.sourceJobId);
    }
  }

  return { uniqueJobs: uniqueNew, updatedExisting: allExisting };
}
