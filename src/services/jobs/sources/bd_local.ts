import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { isJobInTrack } from "../track_matcher";

export interface BDLocalSearchParams {
  skills?: string[];
  track?: string;
  limit?: number;
}

// Major Tech Companies, MNCs, Telcos, Banks & Fintechs in Bangladesh
const BD_TARGET_ENTITIES = [
  // Top BD Tech & Software Companies
  "Brain Station 23", "BJIT", "Cefalo", "Enosis Solutions", "Therap BD", 
  "Kona Software Lab", "Vivasoft", "Selise", "Kaz Software", "DataSoft", 
  "Chaldal", "Pathao", "ShopUp", "Dynamic Solution Innovators", "TigerIT",
  // Telecoms & Network Operators in Bangladesh
  "Grameenphone", "Robi Axiata", "Banglalink", "Airtel Bangladesh", "Teletalk Bangladesh",
  // MNCs in Bangladesh
  "Samsung R&D Institute Bangladesh", "Huawei Bangladesh", "Optimizely", 
  "British American Tobacco", "Unilever Bangladesh", "Nestle Bangladesh",
  // BRAC Ecosystem & Major Fintechs
  "bKash", "Nagad", "BRAC Bank", "BRAC IT Services", "Circle Fintech", "Upay",
  // Public & Private Commercial Banks in Bangladesh
  "City Bank Bangladesh", "Eastern Bank", "Dutch-Bangla Bank", "Standard Chartered Bangladesh",
  "Mutual Trust Bank", "Islami Bank Bangladesh", "Prime Bank", "United Commercial Bank", "Sonali Bank",
  // Conglomerates & Domestic Giants
  "Akij Group", "AkijBashir", "Renata Limited", "Radiant Pharmaceuticals", "Square Group", "Beximco", "Walton"
];

const EXCLUDED_KEYWORDS = [
  "teacher", "lecturer", "professor", "faculty", "instructor", "teaching assistant",
  "bcs", "government", "govt", "ministry", "directorate", "cadre",
  "accountant", "teller", "branch manager", "credit officer", "relationship manager",
  "cashier", "security guard", "receptionist", "call center", "customer support"
];

function isDisallowedRole(title: string): boolean {
  const t = title.toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => t.includes(kw));
}

export async function fetchBDLocalJobs(params: BDLocalSearchParams = {}): Promise<RawDiscoveredJob[]> {
  const jobs: RawDiscoveredJob[] = [];
  const seenUrls = new Set<string>();
  const limit = Math.max(params.limit || 40, 20);
  const track = params.track || "all";

  // Search queries targeting BD tech roles across tech companies, MNCs, and banks
  const allQueries = [
    // Core Engineering & Web Development
    { keywords: "Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Junior Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Web Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Frontend Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Backend Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Full Stack Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Associate Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },

    // Tech Stacks & Frameworks
    { keywords: "MERN Stack Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "MEAN Stack Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "React Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Next.js Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Node.js Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Laravel Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "PHP Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Spring Boot Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Java Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Python Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Django Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "FastAPI Developer", location: "Dhaka, Bangladesh", category: "swe" },

    // Mobile & App Development
    { keywords: "Mobile App Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Flutter Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "React Native Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Android Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "iOS Developer", location: "Dhaka, Bangladesh", category: "swe" },

    // AI, Machine Learning & LLMs
    { keywords: "AI Engineer", location: "Bangladesh", category: "ai" },
    { keywords: "AI Backend Engineer", location: "Bangladesh", category: "ai" },
    { keywords: "Machine Learning Engineer", location: "Bangladesh", category: "ai" },
    { keywords: "Deep Learning Engineer", location: "Bangladesh", category: "ai" },
    { keywords: "LLM Engineer", location: "Bangladesh", category: "ai" },
    { keywords: "Generative AI Developer", location: "Bangladesh", category: "ai" },

    // Data Engineering
    { keywords: "Data Engineer", location: "Bangladesh", category: "data" },
    { keywords: "Database Engineer", location: "Dhaka, Bangladesh", category: "data" },
    { keywords: "SQL Developer", location: "Dhaka, Bangladesh", category: "data" },
    { keywords: "ETL Developer", location: "Dhaka, Bangladesh", category: "data" },

    // Top BD Employers & Tech Hubs (Telcos, Fintechs, Banks, Conglomerates)
    { keywords: "Renata Limited AI Engineer", location: "Dhaka, Bangladesh", category: "ai" },
    { keywords: "Radiant Pharmaceuticals IT", location: "Dhaka, Bangladesh", category: "ai" },
    { keywords: "Grameenphone Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Robi Axiata Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Banglalink Digital Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Airtel Bangladesh Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Teletalk IT Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "bKash Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Nagad Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "BRAC Bank Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "BRAC IT Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Circle Fintech Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Upay Software Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Dutch-Bangla Bank IT", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "City Bank Bangladesh IT", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Eastern Bank IT Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Islami Bank IT Officer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Mutual Trust Bank IT", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Sonali Bank IT Programmer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Standard Chartered Bangladesh IT", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Brain Station 23 Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "BJIT Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Cefalo Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Enosis Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Therap Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Samsung R&D Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Square Pharma Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Walton Software Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Beximco IT Engineer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Akij Group Software Developer", location: "Dhaka, Bangladesh", category: "swe" },
    { keywords: "Akij IT Engineer", location: "Dhaka, Bangladesh", category: "swe" }
  ];

  // Filter queries based on requested discovery track
  const trackNormalized = track.toLowerCase();
  let selectedQueries = allQueries;
  if (trackNormalized.includes("ai") || trackNormalized.includes("ml")) {
    selectedQueries = allQueries.filter((q) => q.category === "ai");
  } else if (trackNormalized.includes("data")) {
    selectedQueries = allQueries.filter((q) => q.category === "data");
  } else if (trackNormalized.includes("swe") || trackNormalized.includes("software") || trackNormalized.includes("mern") || trackNormalized.includes("python")) {
    selectedQueries = allQueries.filter((q) => q.category === "swe");
  }

  // Use up to 28 top relevant queries per track
  const activeQueries = selectedQueries.slice(0, 28);

  const fetchHeaders = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
  };

  const queryPromises = activeQueries.map(async (q) => {
    try {
      const encodedKw = encodeURIComponent(q.keywords);
      const encodedLoc = encodeURIComponent(q.location);
      // f_TPR=r604800 is past 7 days on LinkedIn guest search
      const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodedKw}&location=${encodedLoc}&f_TPR=r604800&start=0`;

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
        if (!rawTitle || isDisallowedRole(rawTitle)) continue;

        // Extract company
        const compMatch = card.match(/<h4[^>]*class="[^"]*base-search-card__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h4>/i);
        const rawComp = compMatch ? decodeHtmlEntities(compMatch[1].replace(/<[^>]+>/g, "").trim()) : "Tech Enterprise";

        // Extract link
        const linkMatch = card.match(/<a[^>]*class="[^"]*base-card__full-link[^"]*"[^>]*href="([^"]+)"/i);
        let link = linkMatch ? linkMatch[1] : "";
        if (link.includes("?")) link = link.split("?")[0];
        if (!link || seenUrls.has(link)) continue;
        seenUrls.add(link);

        // Extract location
        const locMatch = card.match(/<span[^>]*class="[^"]*job-search-card__location[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
        const loc = locMatch ? decodeHtmlEntities(locMatch[1].replace(/<[^>]+>/g, "").trim()) : "Dhaka, Bangladesh";

        // Seniority
        const tLower = rawTitle.toLowerCase();
        let seniority: SeniorityLevel = "mid";
        if (tLower.includes("senior") || tLower.includes("sr.") || tLower.includes("lead") || tLower.includes("principal")) {
          seniority = "senior";
        } else if (tLower.includes("junior") || tLower.includes("jr.") || tLower.includes("intern") || tLower.includes("associate") || tLower.includes("trainee") || tLower.includes("fresher")) {
          seniority = "junior";
        }

        const isKnownBDCompany = BD_TARGET_ENTITIES.some(
          (entity) => rawComp.toLowerCase().includes(entity.toLowerCase()) || entity.toLowerCase().includes(rawComp.toLowerCase())
        );

        const jobObj: RawDiscoveredJob = {
          title: rawTitle,
          company: rawComp,
          location: loc || "Dhaka, Bangladesh",
          country: "Bangladesh",
          remoteType: loc.toLowerCase().includes("remote") ? "remote" : "onsite",
          employmentType: "full-time",
          seniorityLevel: seniority,
          salaryCurrency: "BDT",
          salaryPeriod: "monthly",
          description: `Live Bangladesh tech opportunity at ${rawComp}: ${rawTitle}. Location: ${loc}. ${isKnownBDCompany ? "(Verified Leading BD Firm / MNC / Bank)" : ""}`,
          requiredSkills: [rawComp, "Software Engineering"],
          preferredSkills: ["Bangladesh IT"],
          postedAt: new Date().toISOString(),
          sourceName: isKnownBDCompany ? `BD Tech & MNCs (${rawComp})` : "Bangladesh IT Jobs",
          sourceUrl: link,
          sourceJobId: `bd-${link.split("/").filter(Boolean).pop() || Math.random().toString(36).slice(2, 8)}`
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

  const settled = await Promise.allSettled(queryPromises);
  for (const s of settled) {
    if (s.status === "fulfilled" && Array.isArray(s.value)) {
      for (const j of s.value) {
        jobs.push(j);
        if (jobs.length >= limit) break;
      }
    }
    if (jobs.length >= limit) break;
  }

  return jobs;
}
