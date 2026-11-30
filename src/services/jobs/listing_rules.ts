/**
 * Shared rules that decide whether a stored job is still worth listing, and which
 * location scope it belongs to. Used by the discovery pipeline (fetcher.ts, shared with the
 * Telegram alert) and by the web job query service, so both agree on what "active" means.
 */

export const MAX_JOB_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
/** Postings dated further than this in the future are treated as bad data. */
export const MAX_FUTURE_SKEW_MS = 7 * 24 * 60 * 60 * 1000;

export const CLOSED_PHRASES = [
  "no longer accepting applications",
  "not accepting applications",
  "job is closed",
  "job closed",
  "position closed",
  "position has been filled",
  "application closed",
  "this job is no longer available",
  "expired job",
  "job has expired",
  "vacancy closed",
  "this job was removed",
  "job was removed",
  "job has been removed",
  "posting has been removed",
  "position has been removed",
  "deadline expired",
  "deadline passed",
  "deadline over",
];

/** Titles that belong to search pages, bot walls, guides or templates rather than vacancies. */
export const JUNK_TITLES = [
  "one moment", "just a moment", "oauth", "tutorial", "quick start",
  "hire freelance", "pick the account", "job section", "redefining global",
  "checking your browser", "security check", "we work remotely |",
  "developers | toptal", "hire ", "interview questions", "interview: questions",
  "job description template", "openings)", "learning & development",
  "help me choose", "talent pool", "resume of", "candidate profile",
  "now hiring:", "jobs, employment", ", employment in", "job openings in",
];

export function hasClosedPhrase(lowerText: string): boolean {
  return CLOSED_PHRASES.some((phrase) => lowerText.includes(phrase));
}

export function isJunkTitle(title: string): boolean {
  const lower = title.toLowerCase();
  return JUNK_TITLES.some((p) => lower.includes(p));
}

/** Parses "Deadline: 12 March 2026" style text. Returns epoch ms or null. */
export function parseDeadlineFromText(lowerText: string): number | null {
  const m = lowerText.match(
    /(?:last date of application|application deadline|deadline)[\s:]*(\d{1,2}\s+[a-z]+,?\s+\d{4}|[a-z]+\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})/i
  );
  if (!m?.[1]) return null;
  const ms = new Date(m[1]).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function isPostedWithinWindow(postedAt: string | null | undefined, now: number): boolean {
  if (!postedAt) return true;
  const postedMs = new Date(postedAt).getTime();
  if (Number.isNaN(postedMs)) return true;
  const age = now - postedMs;
  return age <= MAX_JOB_AGE_MS && age >= -MAX_FUTURE_SKEW_MS;
}

// ---------------------------------------------------------------------------
// Location scopes
// ---------------------------------------------------------------------------

export interface LocatableJob {
  country?: string | null;
  location?: string | null;
  remoteType?: unknown;
  description?: string | null;
  company?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
}

const FOREIGN_MARKERS = [
  "usa", "united states", "germany", "united kingdom", "uk", "canada", "australia", "minnesota", "london", "berlin",
];

const BD_PLACES = [
  "bangladesh", "dhaka", "chittagong", "chattogram", "sylhet", "rajshahi", "khulna", "gazipur", "barisal",
  "barishal", "rangpur", "mymensingh", "comilla", "bogura", "savar", "narayanganj", "gulshan", "banani",
  "mohakhali", "tejgaon", "motijheel", "uttara", "dhanmondi", "mirpur", "baridhara", "kawran bazar", "bhaluka",
];

const BD_DOMAINS = ["bdjobs.com", "careerjet.com.bd", "bdtechjobs.com", "chakri.com", ".bd/"];

const BD_DESCRIPTION_RE =
  /\b(bangladesh|dhaka|chittagong|chattogram|sylhet|gulshan|banani|mohakhali|tejgaon|motijheel|uttara|dhanmondi|mirpur)\b/i;

/** Employers with an established Bangladesh presence (tech, telecom, banks, FMCG, pharma, MNCs). */
const BD_COMPANIES = [
  "brain station 23", "bjit", "enosis", "kaz software", "tigerit", "reve systems", "selise", "therap",
  "wpdeveloper", "ollyo", "chaldal", "pathao", "shohoz", "shopup", "10 minute school", "shajgoj", "priyo",
  "bikroy", "bkash", "nagad", "upay", "robi", "grameenphone", "datasoft", "nascenia", "cefalo", "inverse ai",
  "bitflux", "coderstrust", "coders trust", "sheba.xyz", "maya apa", "orjon", "deligram", "next ventures",
  "nextventures", "field nation", "samsung r&d", "srbd", "dynamic solution", "kona software", "leadsoft",
  "southtech", "orbitax", "relisource", "braincraft", "vivasoft", "appscode", "shikho", "arogga", "amarstock",
  "sharetrip", "gozayaan", "truck lagbe", "walton", "unilever", "reckitt", "marico", "akij", "pran", "rfl",
  "meghna group", "city group", "square group", "transcom", "aci limited", "bashundhara", "partex",
  "olympic industries", "square pharma", "incepta", "beximco", "renata", "eskayef", "aristopharma",
  "acme laboratories", "opsonin", "beacon pharma", "evercare", "labaid", "banglalink", "teletalk",
  "summit communications", "fiber@home", "amber it", "link3", "brac bank", "city bank", "dutch-bangla",
  "dbbl", "eastern bank", "standard chartered", "hsbc", "mutual trust bank", "prime bank", "dhaka bank",
  "bank asia", "islami bank", "idlc", "ipdc", "lankabangla", "bsrm", "ksrm", "british american tobacco",
  "batb", "berger paints", "daraz", "rokomari", "pickaboo", "foodpanda", "redx", "paperfly", "bata",
  "apex footwear",
];

export function isBangladeshEligibleJob(job: LocatableJob): boolean {
  const country = (job.country || "").toLowerCase().trim();
  const location = (job.location || "").toLowerCase().trim();
  const company = (job.company || "").toLowerCase().trim();
  const sourceUrl = (job.sourceUrl || "").toLowerCase();
  const sourceName = (job.sourceName || "").toLowerCase();

  if (FOREIGN_MARKERS.some((fc) => country === fc || location.includes(fc))) return false;
  if (country.includes("bangladesh") || country === "bd") return true;
  if (BD_PLACES.some((p) => location.includes(p))) return true;
  if (BD_DOMAINS.some((d) => sourceUrl.includes(d) || sourceName.includes(d))) return true;
  if (BD_DESCRIPTION_RE.test(job.description || "")) return true;
  if (BD_COMPANIES.some((c) => company.includes(c))) return !location.includes("worldwide");
  return false;
}

export function isWorldwideJob(job: LocatableJob): boolean {
  const country = (job.country || "").toLowerCase().trim();
  const location = (job.location || "").toLowerCase().trim();
  const remoteType = typeof job.remoteType === "string" ? job.remoteType.toLowerCase().trim() : "";

  if (country === "worldwide" || country === "remote" || country.includes("global")) return true;
  if (["worldwide", "anywhere", "work from anywhere", "global"].some((w) => location.includes(w))) return true;
  if (remoteType === "remote" && (location === "" || location === "n/a" || location === "remote")) return true;
  return /\b(worldwide|anywhere|work from anywhere|open to all locations|global remote)\b/i.test(job.description || "");
}

const COUNTRY_PLACES: Record<string, string[]> = {
  usa: ["usa", "united states", "u.s.", "new york", "san francisco", "california", "texas", "seattle"],
  uk: ["united kingdom", "london", "england", "manchester", "scotland"],
  germany: ["germany", "deutschland", "berlin", "munich", "frankfurt", "hamburg"],
  india: ["india", "bangalore", "bengaluru", "delhi", "hyderabad", "mumbai", "pune", "chennai"],
  canada: ["canada", "toronto", "vancouver", "montreal", "ottawa"],
  australia: ["australia", "sydney", "melbourne", "brisbane"],
};

const COUNTRY_ALIASES: Record<string, string> = {
  "united states": "usa", us: "usa", "united kingdom": "uk", bd: "bangladesh", remote: "worldwide",
};

export function matchesCountry(rawTarget: string, job: LocatableJob): boolean {
  const target = COUNTRY_ALIASES[rawTarget] || rawTarget;
  if (target === "bangladesh") return isBangladeshEligibleJob(job);
  if (target === "worldwide") return isWorldwideJob(job);

  const country = (job.country || "").toLowerCase();
  const location = (job.location || "").toLowerCase();
  const places = COUNTRY_PLACES[target];
  if (places) {
    if (target === "uk" && country === "uk") return true;
    return places.some((p) => country.includes(p) || location.includes(p));
  }
  return country.includes(target) || location.includes(target);
}
