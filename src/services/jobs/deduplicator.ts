import { Job } from "@/types/job";

function normalizeString(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function deduplicateJobs(jobs: Job[], existingJobs: Job[] = []): { uniqueJobs: Job[]; updatedExisting: Job[] } {
  const allExisting = [...existingJobs];
  const uniqueNew: Job[] = [];

  for (const job of jobs) {
    const normTitle = normalizeString(job.title);
    const normCompany = normalizeString(job.company);

    // Look for duplicate in existing or newly added jobs
    const matchIndex = allExisting.findIndex((ex) => {
      const exTitle = normalizeString(ex.title);
      const exCompany = normalizeString(ex.company);
      
      // Exact title and company or same source url
      if (ex.sourceUrl === job.sourceUrl) return true;
      if (normCompany.length > 2 && normTitle.length > 4) {
        if (normCompany === exCompany && (normTitle.includes(exTitle) || exTitle.includes(normTitle))) {
          return true;
        }
      }
      return false;
    });

    if (matchIndex !== -1) {
      // Merge source information into canonical existing job
      const existing = allExisting[matchIndex];
      const sourceExists = existing.allSources?.some((s) => s.sourceName === job.sourceName);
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
      // Update last checked
      existing.lastCheckedAt = new Date().toISOString();
    } else {
      allExisting.push(job);
      uniqueNew.push(job);
    }
  }

  return { uniqueJobs: uniqueNew, updatedExisting: allExisting };
}
