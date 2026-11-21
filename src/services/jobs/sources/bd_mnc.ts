import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { isJobInTrack } from "../track_matcher";

export interface BDMncSearchParams {
  skills?: string[];
  track?: string;
  limit?: number;
}

// Major Multinationals in Bangladesh known for hiring Tech, IT, Data, and Software professionals
const MNC_TECH_TARGETS = [
  // Tech & Telecom MNCs in BD
  { company: "Samsung R&D Institute Bangladesh", query: "Samsung R&D Bangladesh Engineer" },
  { company: "Huawei Technologies", query: "Huawei Technologies Bangladesh Engineer" },
  { company: "Ericsson", query: "Ericsson Bangladesh Engineer" },
  { company: "Microsoft Bangladesh", query: "Microsoft Bangladesh" },
  { company: "Oracle", query: "Oracle Bangladesh" },
  { company: "IBM", query: "IBM Bangladesh" },
  { company: "Dell Technologies", query: "Dell Bangladesh" },
  { company: "Siemens", query: "Siemens Bangladesh Engineer" },

  // FMCG, Tobacco & Consumer Goods MNCs
  { company: "Unilever Bangladesh", query: "Unilever Bangladesh IT Data" },
  { company: "British American Tobacco", query: "BAT Bangladesh Digital Tech" },
  { company: "Nestlé Bangladesh", query: "Nestle Bangladesh IT" },
  { company: "Marico Bangladesh", query: "Marico Bangladesh IT" },
  { company: "Reckitt Benckiser", query: "Reckitt Bangladesh IT" },

  // Logistics, Shipping & Supply Chain MNCs
  { company: "Maersk", query: "Maersk Bangladesh Engineer" },
  { company: "DHL Express", query: "DHL Express Bangladesh IT" },
  { company: "Mediterranean Shipping Company (MSC)", query: "MSC Bangladesh IT" },

  // E-commerce, Retail & Tech Marketplaces
  { company: "Daraz (Alibaba Group)", query: "Daraz Bangladesh Engineer Developer" },
  { company: "Bikroy (Saltside)", query: "Bikroy Bangladesh Developer Engineer" },
  { company: "Bata Shoe Company", query: "Bata Bangladesh IT" },

  // Manufacturing, Packaging & Industrial MNCs
  { company: "Avery Dennison", query: "Avery Dennison Bangladesh Software Engineer" },
  { company: "Berger Paints", query: "Berger Paints Bangladesh Software IT" },
  { company: "LafargeHolcim", query: "LafargeHolcim Bangladesh IT" },
  { company: "Chevron Bangladesh", query: "Chevron Bangladesh IT Automation" },

  // Consulting & Tech Advisory MNCs
  { company: "Ernst & Young (EY)", query: "EY Bangladesh Technology Data" },
  { company: "KPMG", query: "KPMG Bangladesh Technology Advisory" },
  { company: "Deloitte", query: "Deloitte Bangladesh Technology" }
];

const EXCLUDED_KEYWORDS = [
  "teacher", "lecturer", "professor", "faculty", "instructor",
  "bcs", "govt", "government", "ministry", "cadre",
  "accountant", "teller", "branch manager", "credit officer",
  "cashier", "security guard", "receptionist", "nurse"
];

function isDisallowed(title: string): boolean {
  const t = title.toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => t.includes(kw));
}

function parseSeniority(title: string): SeniorityLevel {
  const t = title.toLowerCase();
  if (t.includes("intern") || t.includes("trainee")) return "intern";
  if (t.includes("junior") || t.includes("associate") || t.includes("officer") || t.includes("specialist")) return "junior";
  if (t.includes("senior") || t.includes("lead") || t.includes("principal") || t.includes("head") || t.includes("manager")) return "senior";
  return "mid";
}

export async function fetchBDMncJobs(params: BDMncSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const seenUrls = new Set<string>();
  const limit = Math.max(params.limit || 30, 15);
  const track = params.track || "all";

  // Pick top 6 MNC search targets per cycle to keep execution fast and polite
  const targetQueries = MNC_TECH_TARGETS.slice(0, 8);

  const fetchHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
  };

  const fetchPromises = targetQueries.map(async (target) => {
    try {
      const encodedKw = encodeURIComponent(target.query);
      const encodedLoc = encodeURIComponent("Bangladesh");
      // f_TPR=r1209600 is past 14 days on LinkedIn guest search
      const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodedKw}&location=${encodedLoc}&f_TPR=r1209600&start=0`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, { headers: fetchHeaders, signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) return [];

      const html = await res.text();
      if (!html || html.length < 200) return [];

      const cardRegex = /<li[\s\S]*?<\/li>/g;
      const cards = html.match(cardRegex) || [];
      const found: RawDiscoveredJob[] = [];

      for (const card of cards) {
        // Extract title
        const titleMatch = card.match(/<h3[^>]*class="[^"]*base-search-card__title[^"]*"[^>]*>([\s\S]*?)<\/h3>/i);
        const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "").trim()) : "";
        if (!rawTitle || isDisallowed(rawTitle)) continue;

        // Extract company
        const compMatch = card.match(/<h4[^>]*class="[^"]*base-search-card__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h4>/i);
        const rawComp = compMatch ? decodeHtmlEntities(compMatch[1].replace(/<[^>]+>/g, "").trim()) : target.company;

        // Extract link
        const linkMatch = card.match(/<a[^>]*class="[^"]*base-card__full-link[^"]*"[^>]*href="([^"]+)"/i);
        let link = linkMatch ? linkMatch[1] : "";
        if (link.includes("?")) link = link.split("?")[0];
        if (!link || seenUrls.has(link)) continue;
        seenUrls.add(link);

        // Extract location
        const locMatch = card.match(/<span[^>]*class="[^"]*job-search-card__location[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        const loc = locMatch ? decodeHtmlEntities(locMatch[1].replace(/<[^>]+>/g, "").trim()) : "Dhaka, Bangladesh";

        // Extract post date
        const timeMatch = card.match(/<time[^>]*datetime="([^"]+)"[^>]*>/i);
        const postedAt = timeMatch ? new Date(timeMatch[1]).toISOString() : new Date().toISOString();

        const isRemote = rawTitle.toLowerCase().includes("remote") || loc.toLowerCase().includes("remote");

        const jobObj: RawDiscoveredJob = {
          title: rawTitle,
          company: rawComp,
          location: loc.includes("Bangladesh") ? loc : `${loc}, Bangladesh`,
          country: "Bangladesh",
          remoteType: isRemote ? ("remote" as RemoteType) : ("onsite" as RemoteType),
          employmentType: "full-time",
          seniorityLevel: parseSeniority(rawTitle),
          description: `Direct tech / corporate opening at ${rawComp} in Bangladesh (${loc}). View details and apply directly.`,
          postedAt,
          sourceName: "MNC Career Portal (BD)",
          sourceUrl: link,
          sourceJobId: `bd-mnc-${Buffer.from(link).toString("base64").slice(0, 16)}`
        };

        if (track !== "all" && !isJobInTrack(jobObj, track)) {
          continue;
        }

        found.push(jobObj);
      }

      return found;
    } catch {
      return [];
    }
  });

  const settled = await Promise.allSettled(fetchPromises);
  for (const s of settled) {
    if (s.status === "fulfilled" && Array.isArray(s.value)) {
      jobs.push(...s.value);
    }
  }

  return jobs.slice(0, limit);
}
