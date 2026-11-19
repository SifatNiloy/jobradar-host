import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { isJobInTrack } from "../track_matcher";

export interface ATSSearchParams {
  skills?: string[];
  countries?: string[];
  titles?: string[];
  limit?: number;
  track?: string;
}

const GREENHOUSE_COMPANIES = [
  { slug: "scaleai", name: "Scale AI" },
  { slug: "vercel", name: "Vercel" },
  { slug: "elevenlabs", name: "ElevenLabs" },
  { slug: "wandb", name: "Weights & Biases" },
  { slug: "automattic", name: "Automattic" },
  { slug: "gitlab", name: "GitLab" },
  { slug: "canonical", name: "Canonical" },
  { slug: "docker", name: "Docker" }
];

const LEVER_COMPANIES = [
  { slug: "palantir", name: "Palantir Technologies" },
  { slug: "anthropic", name: "Anthropic" },
  { slug: "linear", name: "Linear" },
  { slug: "supabase", name: "Supabase" }
];

const TECH_KEYWORDS = [
  "forward deployed", "fde", "ai engineer", "prompt engineer", "machine learning",
  "deep learning", "full stack", "fullstack", "backend", "frontend", "web developer",
  "software engineer", "devops", "platform engineer", "data engineer", "nlp", "llm"
];

function isTechJob(title: string): boolean {
  const lower = title.toLowerCase();
  return TECH_KEYWORDS.some((kw) => lower.includes(kw));
}

function cleanHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function detectSeniority(title: string): SeniorityLevel {
  const lower = title.toLowerCase();
  if (lower.includes("lead") || lower.includes("principal") || lower.includes("staff") || lower.includes("director") || lower.includes("senior") || lower.includes("sr.")) {
    return "senior";
  }
  if (lower.includes("junior") || lower.includes("jr.") || lower.includes("intern") || lower.includes("entry") || lower.includes("associate")) {
    return "junior";
  }
  return "mid";
}

function detectRemote(locationName: string, title: string): { remoteType: RemoteType; country: string } {
  const locLower = locationName.toLowerCase();
  const titleLower = title.toLowerCase();
  const text = `${locLower} ${titleLower}`;

  let remoteType: RemoteType = "onsite";
  if (text.includes("remote") || text.includes("anywhere") || text.includes("distributed") || text.includes("virtual")) {
    remoteType = "remote";
  } else if (text.includes("hybrid")) {
    remoteType = "hybrid";
  }

  let country = locationName || "Worldwide";
  if (text.includes("bangladesh") || text.includes("dhaka")) {
    country = "Bangladesh";
  } else if (text.includes("united states") || text.includes("usa") || text.includes("ny") || text.includes("san francisco") || text.includes("remote - us")) {
    country = "United States";
  } else if (text.includes("united kingdom") || text.includes("london") || text.includes("uk")) {
    country = "United Kingdom";
  } else if (text.includes("germany") || text.includes("berlin") || text.includes("munich")) {
    country = "Germany";
  } else if (remoteType === "remote") {
    country = "Worldwide / Remote";
  }

  return { remoteType, country };
}

export async function fetchDirectATSJobs(params: ATSSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const limit = params.limit || 50;

  const fetchHeaders = {
    "User-Agent": "JobRadar-Discovery/2.0 (Career Engine; tech jobs)",
    "Accept": "application/json"
  };

  // 1. Fetch from Greenhouse Companies in parallel
  const ghPromises = GREENHOUSE_COMPANIES.map(async (comp) => {
    try {
      const url = `https://boards-api.greenhouse.io/v1/boards/${comp.slug}/jobs?content=true`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url, { headers: fetchHeaders, signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return [];

      const data = await res.json();
      const list = Array.isArray(data.jobs) ? data.jobs : [];
      const companyJobs: RawDiscoveredJob[] = [];

      for (const item of list) {
        if (!item.title || !isTechJob(item.title)) continue;

        const locName = item.location?.name || "Remote / Worldwide";
        const { remoteType, country } = detectRemote(locName, item.title);
        const postedAt = item.updated_at ? item.updated_at.split("T")[0] : new Date().toISOString().split("T")[0];

        const ghDesc = item.content
          ? cleanHtml(item.content).slice(0, 6000)
          : `Direct opening at ${comp.name}: ${item.title}. Verified live ATS posting from Greenhouse.`;

        const jobObj: RawDiscoveredJob = {
          title: item.title,
          company: comp.name,
          companyLogo: null,
          location: locName,
          country,
          remoteType,
          employmentType: "full-time",
          seniorityLevel: detectSeniority(item.title),
          salaryMin: null,
          salaryMax: null,
          salaryCurrency: null,
          salaryPeriod: null,
          description: ghDesc,
          requiredSkills: [comp.name, "Software Engineering"],
          preferredSkills: ["AI", "Cloud", "Distributed Systems"],
          sourceName: "Greenhouse Direct ATS",
          sourceUrl: item.absolute_url || `https://boards.greenhouse.io/${comp.slug}/jobs/${item.id}`,
          sourceJobId: `gh-${item.id}`,
          postedAt
        };

        if (params.track && params.track !== "all" && !isJobInTrack(jobObj, params.track)) {
          continue;
        }

        companyJobs.push(jobObj);

        if (companyJobs.length >= 10) break;
      }
      return companyJobs;
    } catch {
      return [];
    }
  });

  // 2. Fetch from Lever Companies in parallel
  const leverPromises = LEVER_COMPANIES.map(async (comp) => {
    try {
      const url = `https://api.lever.co/v0/postings/${comp.slug}?mode=json`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url, { headers: fetchHeaders, signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return [];

      const list = await res.json();
      if (!Array.isArray(list)) return [];
      const companyJobs: RawDiscoveredJob[] = [];

      for (const item of list) {
        if (!item.text || !isTechJob(item.text)) continue;

        const locName = item.categories?.location || "Remote / Worldwide";
        const { remoteType, country } = detectRemote(locName, item.text);
        const postedAt = item.createdAt ? new Date(item.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0];

        const leverFull = [item.descriptionPlain, item.additionalPlain].filter(Boolean).join("\n\n");
        const leverDesc = leverFull
          ? leverFull.slice(0, 6000)
          : (item.description ? cleanHtml(item.description).slice(0, 6000) : `Direct verified opening at ${comp.name}: ${item.text}. Real-time job posting from Lever ATS.`);

        const jobObj: RawDiscoveredJob = {
          title: item.text,
          company: comp.name,
          companyLogo: null,
          location: locName,
          country,
          remoteType,
          employmentType: "full-time",
          seniorityLevel: detectSeniority(item.text),
          salaryMin: item.salaryRange?.min || null,
          salaryMax: item.salaryRange?.max || null,
          salaryCurrency: item.salaryRange?.currency || null,
          salaryPeriod: item.salaryRange?.interval || null,
          description: leverDesc,
          requiredSkills: [comp.name, "Software Engineering"],
          preferredSkills: ["AI", "Systems", "TypeScript"],
          sourceName: "Lever Direct ATS",
          sourceUrl: item.hostedUrl || `https://jobs.lever.co/${comp.slug}/${item.id}`,
          sourceJobId: `lever-${item.id}`,
          postedAt
        };

        if (params.track && params.track !== "all" && !isJobInTrack(jobObj, params.track)) {
          continue;
        }

        companyJobs.push(jobObj);

        if (companyJobs.length >= 12) break;
      }
      return companyJobs;
    } catch {
      return [];
    }
  });

  const allResults = await Promise.allSettled([...ghPromises, ...leverPromises]);
  for (const res of allResults) {
    if (res.status === "fulfilled" && Array.isArray(res.value)) {
      jobs.push(...res.value);
    }
  }

  console.log(`[JobRadar Direct ATS] Ingested ${jobs.length} verified live openings from Greenhouse & Lever`);
  return jobs.slice(0, limit);
}
