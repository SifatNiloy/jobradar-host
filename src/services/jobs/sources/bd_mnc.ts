import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { isJobInTrack } from "../track_matcher";

export interface BDMncSearchParams {
  skills?: string[];
  track?: string;
  limit?: number;
}

// Major Multinationals, Telcos, Banks, and Domestic Conglomerates in Bangladesh hiring Tech, AI, and Software professionals
const MNC_TECH_TARGETS = [
  // 1. Telecom Operators (GP, Robi, Banglalink, Airtel, Teletalk)
  { company: "Grameenphone (Telenor)", query: "Grameenphone Software Engineer AI Developer", category: "swe" },
  { company: "Robi Axiata & Airtel", query: "Robi Axiata Airtel Software Developer Engineer", category: "swe" },
  { company: "Banglalink (VEON)", query: "Banglalink Digital Software Developer Engineer", category: "swe" },
  { company: "Teletalk Bangladesh", query: "Teletalk Programmer IT Officer Engineer", category: "swe" },

  // 2. BRAC Ecosystem & Major Fintech / MFS / Circle
  { company: "bKash Limited", query: "bKash Software Engineer Developer AI", category: "swe" },
  { company: "Nagad", query: "Nagad Software Engineer Developer AI", category: "swe" },
  { company: "BRAC & BRAC Bank", query: "BRAC Bank IT Software Engineer", category: "swe" },
  { company: "BRAC IT Services (biTS)", query: "BRAC IT Software Developer Engineer", category: "swe" },
  { company: "Circle Fintech", query: "Circle Fintech Software Engineer Developer", category: "swe" },
  { company: "Upay (UCB Fintech)", query: "Upay Fintech Software Engineer Developer", category: "swe" },

  // 3. Bangladesh Commercial & State Banks (IT & Digital Engineering)
  { company: "Dutch-Bangla Bank (DBBL)", query: "Dutch-Bangla Bank IT Software Developer", category: "swe" },
  { company: "The City Bank Limited", query: "City Bank Bangladesh Software IT Developer", category: "swe" },
  { company: "Eastern Bank (EBL)", query: "Eastern Bank IT Developer Engineer", category: "swe" },
  { company: "Islami Bank Bangladesh", query: "Islami Bank IT Officer Programmer Software", category: "swe" },
  { company: "Mutual Trust Bank (MTB)", query: "Mutual Trust Bank IT Software Engineer", category: "swe" },
  { company: "Prime Bank Limited", query: "Prime Bank IT Developer Engineer", category: "swe" },
  { company: "United Commercial Bank (UCB)", query: "UCB Bank IT Software Engineer", category: "swe" },
  { company: "Standard Chartered Bangladesh", query: "Standard Chartered Bangladesh Technology Developer", category: "swe" },
  { company: "HSBC Bangladesh", query: "HSBC Bangladesh Technology Software", category: "swe" },
  { company: "Sonali Bank PLC", query: "Sonali Bank Senior Officer IT Programmer", category: "swe" },

  // 4. Domestic Pharma & Conglomerates hiring AI & Software
  { company: "Renata Limited", query: "Renata Limited AI Engineer Developer", category: "ai" },
  { company: "Radiant Pharmaceuticals", query: "Radiant Pharmaceuticals Engineer IT", category: "ai" },
  { company: "Square Group / Square Pharma", query: "Square Pharmaceuticals Engineer IT", category: "swe" },
  { company: "Beximco Pharmaceuticals", query: "Beximco Engineer Developer IT", category: "swe" },
  { company: "Incepta Pharmaceuticals", query: "Incepta Pharmaceuticals IT Engineer", category: "swe" },
  { company: "Walton Digi-Tech / Walton", query: "Walton Software Engineer Developer AI", category: "ai" },
  { company: "ACI Limited", query: "ACI Limited Software Engineer Developer", category: "swe" },
  { company: "PRAN-RFL Group", query: "PRAN-RFL Software IT Developer", category: "swe" },
  { company: "Akij Group / AkijBashir", query: "Akij Software IT Developer", category: "swe" },

  // 5. Tech & Telecom MNCs in BD
  { company: "Samsung R&D Institute Bangladesh", query: "Samsung R&D Bangladesh Engineer AI", category: "ai" },
  { company: "Huawei Technologies", query: "Huawei Technologies Bangladesh Engineer", category: "ai" },
  { company: "Ericsson", query: "Ericsson Bangladesh Engineer", category: "swe" },
  { company: "Microsoft Bangladesh", query: "Microsoft Bangladesh", category: "swe" },
  { company: "Oracle", query: "Oracle Bangladesh", category: "data" },
  { company: "IBM", query: "IBM Bangladesh", category: "ai" },
  { company: "Dell Technologies", query: "Dell Bangladesh", category: "swe" },
  { company: "Siemens", query: "Siemens Bangladesh Engineer", category: "swe" },

  // 6. FMCG, Tobacco & Consumer Goods MNCs
  { company: "Unilever Bangladesh", query: "Unilever Bangladesh IT Data", category: "data" },
  { company: "British American Tobacco", query: "BAT Bangladesh Digital Tech", category: "swe" },
  { company: "Nestlé Bangladesh", query: "Nestle Bangladesh IT", category: "swe" },
  { company: "Marico Bangladesh", query: "Marico Bangladesh IT", category: "swe" },
  { company: "Reckitt Benckiser", query: "Reckitt Bangladesh IT", category: "swe" },

  // 7. Logistics, Shipping & Supply Chain MNCs
  { company: "Maersk", query: "Maersk Bangladesh Engineer Data", category: "data" },
  { company: "DHL Express", query: "DHL Express Bangladesh IT", category: "swe" },
  { company: "Mediterranean Shipping Company (MSC)", query: "MSC Bangladesh IT", category: "swe" },

  // 8. E-commerce, Retail & Tech Marketplaces
  { company: "Daraz (Alibaba Group)", query: "Daraz Bangladesh Engineer Developer AI", category: "ai" },
  { company: "Bikroy (Saltside)", query: "Bikroy Bangladesh Developer Engineer", category: "swe" },
  { company: "Bata Shoe Company", query: "Bata Bangladesh IT", category: "swe" },

  // 9. Manufacturing, Packaging & Industrial MNCs
  { company: "Avery Dennison", query: "Avery Dennison Bangladesh Software Engineer", category: "swe" },
  { company: "Berger Paints", query: "Berger Paints Bangladesh Software IT", category: "swe" },
  { company: "LafargeHolcim", query: "LafargeHolcim Bangladesh IT", category: "swe" },
  { company: "Chevron Bangladesh", query: "Chevron Bangladesh IT Automation", category: "data" },

  // 10. Consulting & Tech Advisory MNCs
  { company: "Ernst & Young (EY)", query: "EY Bangladesh Technology Data AI", category: "ai" },
  { company: "KPMG", query: "KPMG Bangladesh Technology Advisory", category: "swe" },
  { company: "Deloitte", query: "Deloitte Bangladesh Technology", category: "swe" }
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

  // Filter and prioritize targets based on requested track
  const trackNormalized = track.toLowerCase();
  let candidateTargets = MNC_TECH_TARGETS;
  if (trackNormalized.includes("ai") || trackNormalized.includes("ml")) {
    candidateTargets = [
      ...MNC_TECH_TARGETS.filter((t) => t.category === "ai"),
      ...MNC_TECH_TARGETS.filter((t) => t.category !== "ai")
    ];
  } else if (trackNormalized.includes("data")) {
    candidateTargets = [
      ...MNC_TECH_TARGETS.filter((t) => t.category === "data"),
      ...MNC_TECH_TARGETS.filter((t) => t.category !== "data")
    ];
  }

  // Run up to 12 targeted queries per cycle
  const targetQueries = candidateTargets.slice(0, 12);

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
