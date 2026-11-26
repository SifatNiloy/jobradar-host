import { RawDiscoveredJob } from "@/types/job";

/**
 * State-owned / public bank circulars published on Teletalk Alljobs
 * (alljobs.teletalk.com.bd), where Bangladesh's government organisations post vacancies.
 * Only bank & state financial institutions are kept; other government posts are not part
 * of the personalized alert.
 */

interface TeletalkGovtJob {
  id: number;
  job_title?: string;
  job_title_bn?: string;
}

interface TeletalkOrg {
  id: number;
  name?: string;
  name_bn?: string;
  website?: string;
  job_created_at?: string;
  govt_jobs?: TeletalkGovtJob[];
}

const STATE_BANK_ORG_REGEX =
  /\bbank\b|bankers'?\s*selection|house building finance|investment corporation of bangladesh|\bicb\b|palli sanchay|karmasangsthan|probashi kallyan|ব্যাংক/i;

export async function fetchTeletalkBankCirculars(options: { sinceDays?: number; maxPages?: number } = {}): Promise<RawDiscoveredJob[]> {
  const sinceMs = Date.now() - (options.sinceDays ?? 14) * 24 * 60 * 60 * 1000;
  const maxPages = options.maxPages ?? 5;
  const orgs: TeletalkOrg[] = [];

  for (let page = 1; page <= maxPages; page++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(`https://alljobs.teletalk.com.bd/api/v1/govt-jobs/org-list?page=${page}&limit=50`, {
        headers: {
          Accept: "application/json, text/plain, */*",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) break;
      const data = await res.json();
      const pageOrgs: TeletalkOrg[] = Array.isArray(data?.govtOrgJobs) ? data.govtOrgJobs : [];
      orgs.push(...pageOrgs);
      const total = Number(data?.count) || 0;
      if (pageOrgs.length === 0 || orgs.length >= total) break;
    } catch {
      break;
    }
  }

  const jobs: RawDiscoveredJob[] = [];
  for (const org of orgs) {
    const name = (org.name || "").trim();
    if (!STATE_BANK_ORG_REGEX.test(`${name} ${org.name_bn || ""}`)) continue;

    const created = org.job_created_at ? new Date(org.job_created_at).getTime() : NaN;
    if (!isNaN(created) && created < sinceMs) continue;

    for (const post of org.govt_jobs || []) {
      const title = (post.job_title || post.job_title_bn || "").trim();
      if (!title) continue;
      const applyUrl = `https://alljobs.teletalk.com.bd/jobs/government/${org.id}?jobId=${post.id}`;
      jobs.push({
        title,
        company: name,
        location: "Bangladesh",
        country: "Bangladesh",
        remoteType: "onsite",
        employmentType: "full-time",
        description:
          `Official recruitment circular by ${name} (${org.name_bn || name}) for the post of ${title}` +
          `${post.job_title_bn ? ` (${post.job_title_bn})` : ""}. State-owned bank / financial institution vacancy published on Teletalk Alljobs. ` +
          `Check the official circular for age limit, education and CGPA requirements before applying.`,
        postedAt: org.job_created_at || new Date().toISOString(),
        sourceName: "Teletalk Alljobs (Govt Bank)",
        sourceUrl: applyUrl,
        sourceJobId: `teletalk-${org.id}-${post.id}`,
      });
    }
  }

  console.log(`[Teletalk Banks] ${jobs.length} state-bank posts from ${orgs.length} organisations scanned.`);
  return jobs;
}
