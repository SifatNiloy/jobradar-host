import { RawDiscoveredJob, RemoteType, SeniorityLevel } from "@/types/job";
import { TECH_TAXONOMY } from "../taxonomy";
import { decodeHtmlEntities } from "@/lib/utils";

/**
 * Fast Unstructured Post Parser
 * Converts human recruiter social posts (LinkedIn feed, Facebook groups, X/Twitter)
 * into verified, structured job listings with direct application links.
 */

const NON_COMPANY_WORDS = new Set([
  "we", "our team", "my company", "urgent", "hiring", "job alert", "career opportunity",
  "chakrihobe", "bdjobs", "linkedin", "facebook", "twitter", "software engineer",
  "developer", "full stack", "react", "next.js", "node.js", "laravel", "python"
]);

export function parseUnstructuredJobPost(rawContent: {
  text: string;
  url: string;
  pageTitle?: string;
  sourceChannel?: string;
  postedDate?: string;
}): RawDiscoveredJob | null {
  const text = decodeHtmlEntities(rawContent.text || "").replace(/\r\n/g, "\n");
  const textLower = text.toLowerCase();
  const url = rawContent.url;

  // 1. Minimum sanity check: Is this a tech hiring post?
  const isHiring = 
    textLower.includes("hiring") ||
    textLower.includes("looking for") ||
    textLower.includes("vacancy") ||
    textLower.includes("opening") ||
    textLower.includes("opportunity") ||
    textLower.includes("job circular") ||
    textLower.includes("send your cv") ||
    textLower.includes("apply at") ||
    textLower.includes("apply to");

  if (!isHiring && text.length < 50) {
    return null;
  }

  // 2. Extract Job Title
  let title = "";

  // Strategy A: Match canonical tech taxonomy titles
  for (const def of TECH_TAXONOMY) {
    for (const kw of [def.title, ...def.aliases]) {
      const regex = new RegExp(`\\b${kw.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\b`, "i");
      if (regex.test(text) || (rawContent.pageTitle && regex.test(rawContent.pageTitle))) {
        title = kw;
        break;
      }
    }
    if (title) break;
  }

  // Strategy B: Fallback regex patterns like "looking for a (Senior Full-Stack Developer)"
  if (!title) {
    const lookingMatch = text.match(/(?:looking for|hiring|seeking)\s+(?:an?|our next)?\s*([A-Za-z\s\-/]+?(?:Developer|Engineer|Architect|Specialist|Lead|Manager))/i);
    if (lookingMatch && lookingMatch[1]) {
      let cand = lookingMatch[1].trim();
      cand = cand.replace(/^(?:passionate|talented|experienced|energetic|dedicated|motivated|dynamic|senior|junior|lead)\s+/i, "");
      if (cand.length > 4 && cand.length < 40) {
        title = cand;
      }
    }
  }

  if (!title) {
    title = "Full-Stack Developer"; // Fallback default
  }

  // Clean any leading adjectives if present
  title = title.replace(/^(?:passionate|talented|experienced|energetic|dedicated|motivated|dynamic)\s+/i, "").trim();

  // 3. Extract Company Name
  let company = "";

  // Pattern 1: "<Company> is looking for..." or "<Company> is hiring..."
  const isLookingMatch = text.match(/([A-Z][A-Za-z0-9\s,&.\-]{2,40})\s+is\s+(?:currently\s+)?(?:looking for|hiring|seeking)/);
  if (isLookingMatch && isLookingMatch[1]) {
    const cand = isLookingMatch[1].trim();
    if (!NON_COMPANY_WORDS.has(cand.toLowerCase()) && cand.length > 2) {
      company = cand;
    }
  }

  // Pattern 2: "at <Company>" (e.g. "Full-Stack Developer at Masty Tech")
  if (!company) {
    const atMatch = text.match(/(?:at|with)\s+([A-Z][A-Za-z0-9\s,&.\-]{2,35})(?:\s+in|\s+is|\.|\,|\n|$)/);
    if (atMatch && atMatch[1]) {
      const cand = atMatch[1].trim();
      if (!NON_COMPANY_WORDS.has(cand.toLowerCase()) && cand.length > 2) {
        company = cand;
      }
    }
  }

  // Pattern 3: Match from domain in email (e.g. hr@masty.tech -> Masty Tech)
  if (!company) {
    const emailMatch = text.match(/[\w.\-]+@([a-zA-Z0-9\-]+)\.(?:tech|com|io|ai|co|dev|net|org)/i);
    if (emailMatch && emailMatch[1]) {
      const rawDomain = emailMatch[1];
      if (!["gmail", "yahoo", "hotmail", "outlook", "chakrihobe", "linkedin"].includes(rawDomain.toLowerCase())) {
        company = rawDomain.charAt(0).toUpperCase() + rawDomain.slice(1);
      }
    }
  }

  if (!company || NON_COMPANY_WORDS.has(company.toLowerCase())) {
    company = "Tech Enterprise";
  }

  // 4. Extract Location and Work Arrangement
  let location = "Dhaka, Bangladesh";
  let country = "Bangladesh";
  let remoteType: RemoteType = "onsite";

  const locMatch = text.match(/Location\s*:\s*([^\n\r,]+(?:,\s*[^\n\r]+)?)/i);
  if (locMatch && locMatch[1]) {
    location = locMatch[1].trim();
  }

  const locLower = `${location} ${textLower}`.toLowerCase();
  if (locLower.includes("remote") || locLower.includes("work from home") || locLower.includes("anywhere")) {
    remoteType = "remote";
    if (!locMatch) location = "Remote / Worldwide";
  } else if (locLower.includes("hybrid")) {
    remoteType = "hybrid";
  } else {
    remoteType = "onsite";
  }

  if (locLower.includes("bangladesh") || locLower.includes("dhaka") || locLower.includes("pallabi") || locLower.includes("banani") || locLower.includes("gulshan") || locLower.includes("chattogram")) {
    country = "Bangladesh";
  } else if (remoteType === "remote") {
    country = "Worldwide / Remote";
  }

  // 5. Extract Salary Range (Support ASCII -, en-dash –, em-dash —)
  let salaryMin: number | null = null;
  let salaryMax: number | null = null;
  let salaryCurrency: string | null = null;
  let salaryPeriod: string | null = null;

  const salRangeMatch = text.match(/(?:salary|compensation|remuneration|pay)[\s:]*([$€£৳]?)\s*([\d,]+)\s*(?:[-–—]|to)\s*([$€£৳]?)\s*([\d,]+)\s*(tk|bdt|usd|eur|gbp|k|\/month|\/yr|monthly|yearly)?/i);
  if (salRangeMatch) {
    const rawMin = parseInt(salRangeMatch[2].replace(/,/g, ""), 10);
    const rawMax = parseInt(salRangeMatch[4].replace(/,/g, ""), 10);
    const unit = (salRangeMatch[5] || salRangeMatch[1] || "").toLowerCase();

    if (!isNaN(rawMin)) salaryMin = rawMin;
    if (!isNaN(rawMax)) salaryMax = rawMax;

    if (unit.includes("tk") || unit.includes("bdt") || unit.includes("৳")) {
      salaryCurrency = "BDT";
      salaryPeriod = "monthly";
    } else if (unit.includes("$") || unit.includes("usd")) {
      salaryCurrency = "USD";
      salaryPeriod = rawMax > 5000 ? "yearly" : "monthly";
    }
  }

  // 6. Extract Application Method (Direct Email or Form Link)
  let directApplyUrl = url;
  const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  if (emailMatch && emailMatch[1]) {
    const email = emailMatch[1];
    const encodedSubject = encodeURIComponent(`Application for ${title} - via JobRadar`);
    directApplyUrl = `mailto:${email}?subject=${encodedSubject}`;
  } else {
    const formMatch = text.match(/(https?:\/\/(?:forms\.gle|docs\.google\.com\/forms|airtable\.com|notion\.so)[^\s"'<>]+)/i);
    if (formMatch && formMatch[1]) {
      directApplyUrl = formMatch[1];
    }
  }

  // 7. Extract Required and Preferred Skills
  const KNOWN_SKILLS = [
    "React.js", "Next.js", "TypeScript", "JavaScript", "Node.js", "PHP", "Laravel",
    "Python", "Django", "FastAPI", "Go", "Golang", "Java", "Spring Boot",
    "PostgreSQL", "MongoDB", "MySQL", "REST APIs", "GraphQL", "Docker", "AWS",
    "Tailwind CSS", "Git", "Machine Learning", "PyTorch", "TensorFlow", "LLMs",
    "Prompt Engineering", "Forward Deployed", "Vue.js", "Angular", "Flutter"
  ];

  const detectedSkills: string[] = [];
  for (const sk of KNOWN_SKILLS) {
    const pat = new RegExp(`\\b${sk.replace(".", "\\.")}\\b`, "i");
    if (pat.test(text)) {
      detectedSkills.push(sk);
    }
  }

  // 8. Seniority
  let seniorityLevel: SeniorityLevel = "mid";
  if (textLower.includes("senior") || textLower.includes("lead") || textLower.includes("architect")) {
    seniorityLevel = "senior";
  } else if (textLower.includes("junior") || textLower.includes("intern") || textLower.includes("entry") || textLower.includes("0 - 2 years") || textLower.includes("0-2 years")) {
    seniorityLevel = "junior";
  }

  // 9. Posted date
  const postedAt = rawContent.postedDate || new Date().toISOString().split("T")[0];

  return {
    title,
    company,
    companyLogo: null,
    location,
    country,
    remoteType,
    employmentType: "full-time",
    seniorityLevel,
    salaryMin,
    salaryMax,
    salaryCurrency,
    salaryPeriod,
    description: text.length > 2500 ? text.slice(0, 2500) : text,
    requiredSkills: detectedSkills.slice(0, 6),
    preferredSkills: detectedSkills.slice(6, 12),
    sourceName: rawContent.sourceChannel || "LinkedIn Post",
    sourceUrl: directApplyUrl.startsWith("mailto:") ? url : directApplyUrl, // keep original link for card, but direct email in apply action
    sourceJobId: `post-${Math.abs(hashString(url))}`,
    postedAt
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash;
}
