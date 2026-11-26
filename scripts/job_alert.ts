import fs from "fs";
import path from "path";
import crypto from "crypto";

// Auto-load .env.local and .env if present
try {
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath)) {
    const lines = fs.readFileSync(envLocalPath, "utf-8").split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
} catch {}

// Ensure primary GEMINI_API_KEY is populated if GEMINI_API_KEY_1 is set
if (!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY_1) {
  process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY_1;
}

import { runJobDiscovery, validateNormalizedJobs } from "../src/services/jobs/fetcher";
import { normalizeDiscoveredJob } from "../src/services/jobs/normalizer";
import { Job, RoleCategory } from "@/types/job";
import { isActualJobPosting } from "../src/services/jobs/job_verifier";
import { buildAlertUserProfile, matchCandidateSkills } from "../src/services/alert/candidate_profile";
import {
  ALERT_CATEGORIES,
  AlertCategoryId,
  classifyAlertCategory,
  getCategoryMeta,
  hasAnyBackgroundSignal,
  isRelocationCategory,
} from "../src/services/alert/alert_categories";
import {
  findCgpaBlock,
  findDegreeMismatch,
  findExperienceBlock,
  findFemaleOnlyBlock,
  findSeniorTitle,
  RuleHit,
} from "../src/services/alert/eligibility_rules";
import { runPersonalizedSweeps } from "../src/services/alert/alert_sources";
import { screenJobsWithAI } from "../src/services/alert/ai_screening";

// ─── CONFIGURATION & ENVIRONMENT ─────────────────────────────────────────────

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || ""; // GitHub Secrets or .env.local; never hardcode it
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "";

const DATA_DIR = path.join(process.cwd(), "data");
const NOTIFIED_FILE = path.join(DATA_DIR, "notified_jobs.json");

// `--dry-run` (or ALERT_DRY_RUN=1): scan and print the Telegram messages, but send nothing and save no state
const DRY_RUN = process.argv.includes("--dry-run") || process.env.ALERT_DRY_RUN === "1";
// `--skip-tech`: skip the tech-track discovery engine (faster local testing of the personalized sweeps)
const SKIP_TECH_TRACKS = process.argv.includes("--skip-tech");

// Tech tracks scanned through the shared discovery engine (LinkedIn, ATS boards, remote boards, web search)
const TECH_TRACKS: RoleCategory[] = [
  "software_engineering",
  "ai_engineering",
  "machine_learning",
  "data_engineering",
  "devops",
  "annotation",
];
const TECH_TRACK_CONCURRENCY = 2;

// Time budget: GitHub Actions kills the job at 30 minutes, so discovery + screening must finish well before
const RUN_STARTED_AT = Date.now();
const SCREENING_DEADLINE_MS = 22 * 60 * 1000;
const SEARCH_BUDGET_SEC = 150;

interface NotifiedEntry {
  hash: string;
  title: string;
  company: string;
  sourceUrl: string;
  notifiedAt: string;
  status?: "rejected"; // screened out; absent for jobs that were actually sent
}

// ─── PERSISTENT DEDUPLICATION STORAGE ────────────────────────────────────────

// Keep hashes for 30 days to guarantee zero duplicate alerts while preventing file bloat
const MAX_HASH_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;    // 14 days max job age

export interface NotifiedDatabase {
  seenHashes: Set<string>;
  seenUrls: Set<string>;
  seenContentKeys: Set<string>;
}

export function normalizeTitle(t?: string | null): string {
  return (t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function normalizeCompany(c?: string | null): string {
  return (c || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Query parameters that only track the visit; everything else (id=, jobId=, gh_jid=...) identifies the job
const TRACKING_PARAM = /^(utm_.*|ref|refid|ref_id|trk|trackingid|src|source|position|pagenum|fbclid|gclid|lipi|originalsubdomain|ln|lang|msockid|from|campaign|medium)$/i;

export function normalizeCleanUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  const lower = rawUrl.toLowerCase();

  // Same job, different URL shapes: jobdetails.asp?id=123 vs /h/details/123, bd.linkedin.com vs www.linkedin.com
  const bdjobsId = lower.match(/bdjobs\.com\/.*?(?:[?&]id=|\/details\/)(\d{5,9})/);
  if (bdjobsId) return `bdjobs.com/job/${bdjobsId[1]}`;
  const linkedInId = lower.match(/linkedin\.com\/jobs\/view\/(?:[^/?#]*?-)?(\d{8,12})/);
  if (linkedInId) return `linkedin.com/jobs/view/${linkedInId[1]}`;

  try {
    const u = new URL(rawUrl);
    const kept = Array.from(u.searchParams.entries())
      .filter(([k]) => !TRACKING_PARAM.test(k))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("&");
    const base = `${u.protocol}//${u.host}${u.pathname}`.toLowerCase().replace(/\/+$/, "");
    return kept ? `${base}?${kept.toLowerCase()}` : base;
  } catch {
    return (rawUrl || "").split("#")[0].toLowerCase().trim().replace(/\/+$/, "");
  }
}

export function computeContentFingerprint(job: Job): string {
  return `${normalizeCompany(job.company)}|${normalizeTitle(job.title)}`;
}

export function computeJobHash(job: Job): string {
  const cleanUrl = normalizeCleanUrl(job.sourceUrl);
  const normTitle = normalizeTitle(job.title);
  const normCompany = normalizeCompany(job.company);
  return crypto
    .createHash("sha256")
    .update(`${cleanUrl}|${normTitle}|${normCompany}`)
    .digest("hex");
}

export function loadNotifiedDatabase(): NotifiedDatabase {
  const seenHashes = new Set<string>();
  const seenUrls = new Set<string>();
  const seenContentKeys = new Set<string>();

  if (!fs.existsSync(NOTIFIED_FILE)) {
    return { seenHashes, seenUrls, seenContentKeys };
  }

  try {
    const raw = fs.readFileSync(NOTIFIED_FILE, "utf-8");
    const list: NotifiedEntry[] = JSON.parse(raw);
    const now = Date.now();

    for (const item of list) {
      if (item.notifiedAt) {
        const age = now - new Date(item.notifiedAt).getTime();
        if (!isNaN(age) && age > MAX_HASH_AGE_MS) continue; // Prune entries >30 days
      }
      if (item.hash) seenHashes.add(item.hash);
      // A screened-out posting hides only itself: the same role listed elsewhere is still checked
      if (item.status === "rejected") continue;
      if (item.sourceUrl) {
        const clean = normalizeCleanUrl(item.sourceUrl);
        if (clean) seenUrls.add(clean);
      }
      if (item.company && item.title) {
        seenContentKeys.add(`${normalizeCompany(item.company)}|${normalizeTitle(item.title)}`);
      }
    }
  } catch {}

  return { seenHashes, seenUrls, seenContentKeys };
}

export function loadNotifiedHashes(): Set<string> {
  return loadNotifiedDatabase().seenHashes;
}

function saveNotifiedHashes(newEntries: NotifiedEntry[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  let existing: NotifiedEntry[] = [];
  if (fs.existsSync(NOTIFIED_FILE)) {
    try {
      existing = JSON.parse(fs.readFileSync(NOTIFIED_FILE, "utf-8"));
    } catch {
      existing = [];
    }
  }

  const now = Date.now();
  const existingMap = new Map<string, NotifiedEntry>();

  // 1. Prune entries older than 30 days automatically on every run
  for (const item of existing) {
    if (item.notifiedAt) {
      const age = now - new Date(item.notifiedAt).getTime();
      if (!isNaN(age) && age > MAX_HASH_AGE_MS) continue; // Prune old hash
    }
    existingMap.set(item.hash, item);
  }

  // 2. Add new entries
  for (const item of newEntries) {
    existingMap.set(item.hash, item);
  }

  const merged = Array.from(existingMap.values());
  fs.writeFileSync(NOTIFIED_FILE, JSON.stringify(merged, null, 2), "utf-8");
}

// ─── FILTERS: GEO, SENIORITY, ROLE ───────────────────────────────────────────

// 1. Domestic Bangladesh Tech Companies, Telcos, Banks, Fintechs & Conglomerates (inherently BD)
export const BD_DOMESTIC_COMPANIES = [
  // 1. Tech, Software & Startups
  "brain station 23", "bjit", "bkash", "brac bank", "cefalo", "kaz software", "tigerit",
  "enosis", "pathao", "chaldal", "shopup", "therapies", "therap bd", "selise", "augmedix",
  "monstarlab", "craftsmen", "leads corporation", "datasoft", "dynamic solution innovators",
  "dsi", "sheba", "shikho", "10 minute school", "redx", "nagad", "vivasoft", "kona software",
  "appscode", "orbitax", "relisource", "braincraft", "sharetrip", "gozayaan", "wpdeveloper",
  "ollyo", "synesis it", "wintel", "dnet", "ergo ventures", "inverse ai", "optimizely bd",
  "optimizely bangladesh", "field nation", "next ventures", "arogga", "amarstock", "truck lagbe",

  // 2. Telecommunications & Network Operators
  "grameenphone", "gp", "telenor", "robi", "robi axiata", "airtel", "airtel bangladesh",
  "banglalink", "veon", "teletalk", "teletalk bangladesh", "summit communications",
  "fiber@home", "amber it", "link3", "carnival internet", "dot internet",

  // 3. BRAC Ecosystem & Social Enterprises
  "brac", "brac bank", "brac it", "brac it services", "bits", "aarong", "bracnet",
  "brac university", "bracu", "brac international", "brac enterprise",

  // 4. Circle Ecosystem & Fintech / MFS / Payments
  "circle", "circle fintech", "circle bd", "circle tech", "circle internet",
  "nagad", "upay", "tap", "trust axiata pay", "nexuspay", "cellfin",
  "sslcommerz", "shurjopay", "portpos", "dmoney", "d money", "ipay", "foster payments", "paywell",

  // 5. Bangladesh Public & State-Owned Commercial Banks (SOCBs) & Specialized Financial Institutions
  "bangladesh bank", "sonali bank", "janata bank", "agrani bank", "rupali bank",
  "basic bank", "bdbl", "bangladesh development bank", "krishi bank", "bangladesh krishi bank",
  "rakub", "rajshahi krishi unnayan bank", "probashi kallyan bank", "karmasangsthan bank",
  "ansar-vdp", "ansar-vdp unnayan bank", "icb", "investment corporation of bangladesh",

  // 6. Bangladesh Private Commercial Banks (PCBs) & Islamic Banks
  "city bank", "the city bank", "eastern bank", "ebl", "dutch-bangla bank", "dutch bangla bank",
  "dbbl", "prime bank", "dhaka bank", "mutual trust bank", "mtb", "islami bank bangladesh",
  "islami bank", "ibbl", "united commercial bank", "ucb", "pubali bank", "trust bank", "tbl",
  "premier bank", "southeast bank", "bank asia", "jamuna bank", "ncc bank", "mercantile bank",
  "one bank", "shimanto bank", "community bank", "community bank bangladesh", "midland bank",
  "meghna bank", "sbac bank", "south bangla agriculture", "nrb bank", "nrb commercial bank",
  "nrbc bank", "nrbc", "global islami bank", "first security islami bank", "fsibl",
  "social islami bank", "sibl", "al-arafah islami bank", "al-arafah", "aibl", "exim bank",
  "shahjalal islami bank", "union bank", "icb islamic bank", "padma bank", "standard bank",
  "modhumoti bank", "bengal commercial bank", "citizens bank",

  // 7. Foreign Commercial Banks in Bangladesh
  "standard chartered", "standard chartered bangladesh", "scb", "hsbc", "hsbc bangladesh",
  "citibank", "citibank n.a.", "commercial bank of ceylon", "state bank of india",
  "sbi bangladesh", "woori bank", "bank alfalah", "national bank of pakistan",

  // 8. Major Non-Bank Financial Institutions (NBFIs)
  "idlc", "idlc finance", "ipdc", "ipdc finance", "lankabangla", "lankabangla finance",
  "dbh finance", "delta brac housing", "united finance",

  // 9. Akij / Akiz Group & Major Domestic Conglomerates / Pharma Giants
  "akij", "akij group", "akijbashir", "akij bashir", "akij venture", "akij resources",
  "akij ceramics", "akij plastics", "akij food", "akij motors", "akiz", "akiz group",
  "renata", "renata limited", "renata plc", "renata pharma", "reneta",
  "radiant", "radiant pharmaceuticals", "radiant pharma", "radiant nutraceuticals",
  "square pharmaceuticals", "square pharma", "square group", "square hospital",
  "beximco", "beximco pharma", "beximco pharmaceuticals", "beximco group",
  "incepta", "incepta pharmaceuticals", "incepta pharma", "eskayef", "sk+f",
  "healthcare pharmaceuticals", "healthcare pharma", "acme laboratories", "acme pharma",
  "opsonin", "opsonin pharma", "aristopharma", "beacon pharmaceuticals", "beacon pharma",
  "popular pharmaceuticals", "popular pharma", "drug international", "navana pharmaceuticals",
  "navana", "orion pharma", "orion group", "walton", "walton hi-tech", "walton digi-tech",
  "pran", "pran-rfl", "pran-rfl group", "meghna group", "meghna group of industries",
  "mgi", "city group", "bashundhara", "bashundhara group", "transcom", "transcom group",
  "aci", "aci limited", "partex", "partex group", "anwar group", "s. alam", "summit",
  "summit group", "summit power", "concord group", "shanta holdings", "dbl group",
  "ha-meem", "envoy group", "apex", "apex footwear", "confidence group", "olympic industries",
  "united group", "united hospital", "labaid", "labaid group", "bsrm", "ksrm", "gph ispat",
  "crown cement", "premier cement", "seven rings cement"
];

// 2. Global Multinational Companies (MNCs)
export const BD_GLOBAL_MNCS = [
  // 10. FMCG & Consumer Goods MNCs
  "unilever", "unilever bangladesh", "reckitt", "reckitt benckiser", "rb bangladesh",
  "procter & gamble", "p&g", "marico", "marico bangladesh", "hemas", "hemas consumer",
  "emami", "emami bangladesh", "dabur", "dabur bangladesh", "rspl health", "rspl",
  "himalaya bangladesh", "himalaya wellness", "pidilite", "nestle", "nestlé", "nestle bangladesh",
  "perfetti van melle", "perfetti",

  // 11. Pharmaceuticals & Healthcare MNCs
  "glaxosmithkline", "gsk", "sanofi", "novartis", "nuvista", "nipro jmi", "nipro",
  "sun pharma", "sun pharmaceutical", "astrazeneca", "evercare", "evercare hospital",
  "roche", "bayer", "basf",

  // 12. Energy, Oil & Power MNCs
  "chevron", "chevron bangladesh", "shell", "shell bangladesh", "bp", "british petroleum",
  "exxonmobil", "total", "totalenergies", "petromax", "petromax lpg", "linde", "linde bangladesh",
  "omera", "omera petroleum",

  // 13. Electronics & Tech Multinationals
  "siemens", "ericsson", "huawei", "samsung", "samsung r&d", "samsung r&d institute bangladesh",
  "srbd", "samsung electronics", "oppo", "xiaomi", "sony", "lg electronics", "panasonic", "philips",
  "whirlpool", "mitsubishi electric", "daewoo",

  // 14. IT & Software Giants
  "microsoft", "oracle", "ibm", "intel", "dell", "dell technologies", "hp inc",
  "hewlett packard", "accenture",

  // 15. Cement & Construction MNCs
  "lafargeholcim", "heidelberg", "heidelberg materials", "cemex",

  // 16. Tobacco MNCs
  "british american tobacco", "bat bangladesh", "batb", "japan tobacco", "jti", "philip morris", "pmi",

  // 17. Logistics & Shipping MNCs
  "msc", "mediterranean shipping", "maersk", "cma cgm", "cosco", "hapag-lloyd",
  "dhl", "dhl express", "fedex", "ups",

  // 18. Beverages & Food MNCs
  "coca-cola", "coca cola", "pepsico", "pepsi", "arla", "arla foods",

  // 19. Agriculture & Chemicals MNCs
  "c.p. bangladesh", "cp bangladesh", "syngenta", "a&e bangladesh", "american & efird",

  // 20. Paints & Coatings MNCs
  "berger", "berger paints", "asian paints", "kansai nerolac", "nerolac", "nippon paint", "jotun",

  // 21. Engineering & Construction EPC MNCs
  "sumitomo", "marubeni", "hyundai engineering", "hyundai e&c", "itd", "italian-thai",
  "l&t", "larsen & toubro", "sinohydro", "power china", "powerchina", "ihi", "jtccl",
  "nippon koei", "tokyu", "obayashi", "shimizu", "jfe", "smec", "china major bridge",
  "samsung c&t", "posco", "posco e&c",

  // 22. Fashion & Retail MNCs
  "bata", "bata shoe", "l'oreal", "loreal", "marks & spencer", "m&s", "uniqlo", "fast retailing",

  // 23. Packaging & Textiles MNCs
  "avery dennison", "sml", "sml bangladesh", "itl bangladesh", "amann", "amann bangladesh",
  "r-pac", "jf&i packaging", "jfi packaging",

  // 24. Consulting & Auditing MNCs
  "kpmg", "ernst & young", "ey", "deloitte",

  // 25. E-commerce & Marketplaces
  "bikroy", "daraz", "saltside"
];

export const BD_LOCAL_COMPANIES = [...BD_DOMESTIC_COMPANIES, ...BD_GLOBAL_MNCS];

export function isFastPathBDEligible(job: Job): boolean {
  // Gate 0: MUST be a verified real job vacancy (reject articles, guides, software downloads)
  if (!isActualJobPosting(job).isValid) {
    return false;
  }

  const loc = (job.location || "").toLowerCase();
  const country = (job.country || "").toLowerCase();
  const company = (job.company || "").toLowerCase();
  const url = (job.sourceUrl || "").toLowerCase();

  const isBDLocation =
    loc.includes("bangladesh") ||
    loc.includes("dhaka") ||
    loc.includes("chattogram") ||
    loc.includes("chittagong") ||
    loc.includes("sylhet") ||
    loc.includes("rajshahi") ||
    country.includes("bangladesh");

  const isBDDomain =
    url.includes("bdjobs.com") ||
    url.includes("careerjet.com.bd") ||
    url.includes("bdtechjobs.com") ||
    url.includes(".com.bd") ||
    url.includes(".org.bd") ||
    url.includes(".gov.bd");

  // 1. Recognized Bangladesh official job boards with Bangladesh location
  if (isBDDomain && isBDLocation) {
    return true;
  }

  // 2. Domestic Bangladesh entities (inherently operating in BD)
  if (BD_DOMESTIC_COMPANIES.some((c) => company.includes(c))) {
    return true;
  }

  // 3. Global Multinationals: ONLY approved if company explicitly mentions "bangladesh" or "bd"
  // (e.g. "Microsoft Bangladesh", "Unilever Bangladesh", "BAT Bangladesh", "Samsung R&D Institute Bangladesh")
  // Raw global brand names like "microsoft" or "oracle" with "Remote" location must NOT fast-path!
  if (
    BD_GLOBAL_MNCS.some((c) => company.includes(c)) &&
    (company.includes("bangladesh") || company.includes("bd") || company.includes("dhaka"))
  ) {
    return true;
  }

  return false;
}

/**
 * True when the job is located in Bangladesh: BD location, BD job board, or a domestic
 * BD employer, unless the location explicitly names another country (e.g. BRAC International, Uganda).
 */
export function isBangladeshJob(job: Job): boolean {
  const loc = `${job.location || ""} ${job.country || ""}`.toLowerCase();
  if (/bangladesh|dhaka|chattogram|chittagong|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|gazipur|narayanganj|cumilla|comilla|bogura/.test(loc)) {
    return true;
  }
  if (isNonBDCountryRestricted(job.location, job.country)) return false;

  const url = (job.sourceUrl || "").toLowerCase();
  if (/bdjobs\.com|teletalk\.com\.bd|careerjet\.com\.bd|bdtechjobs\.com|\.com\.bd|\.org\.bd|\.gov\.bd|\.edu\.bd/.test(url)) {
    return true;
  }
  const company = (job.company || "").toLowerCase();
  if (BD_DOMESTIC_COMPANIES.some((c) => c.length > 3 && company.includes(c))) return true;
  if (BD_GLOBAL_MNCS.some((c) => company.includes(c)) && /bangladesh|\bbd\b|dhaka/.test(company)) return true;
  return false;
}

// 1. GEO-ELIGIBILITY: "Remote does not mean Worldwide"
const GEO_EXCLUSION_PATTERNS = [
  // Explicit country exclusions
  /\b(us only|usa only|united states only|u\.s\. only)\b/i,
  /\b(eu only|europe only|eea only|uk only|united kingdom only)\b/i,
  /\b(americas only|north america only|latam only|latin america only|emea only|apac only)\b/i,
  /\b(canada only|australia only|germany only|france only|india only)\b/i,

  // Residency requirements across platforms
  /\bmust (reside|be located|live|be based) in (the )?(us|usa|united states|uk|europe|eu|eea|canada|north america|australia|germany|france|netherlands|latin america|latam)\b/i,
  /\b(located|based) in (the )?(united states|us|usa|uk|europe|eu|canada)\b/i,
  /\b(open|eligible) only to (us|u\.s\.|united states|uk|eu|canadian) (citizens|residents)\b/i,
  /\bus citizenship (is )?required\b/i,
  /\b(green card or us citizen|permanent resident or citizen)\b/i,
  /\b(active )?security clearance required\b/i,
  /\b(hire|hiring) (only in|exclusively in) (the )?(us|usa|united states|uk|europe|canada)\b/i,
  /\bno international (applicants|applications|candidates|hiring)\b/i,

  // US Work Authorization & Tax/Employment Types
  /\b(w2 only|w-2 only|c2c only|corp-to-corp only|1099 only)\b/i,
  /\bwork authorization in (the )?(us|usa|united states|eu|uk)\b/i,
  /\bauthorized to work in the (us|usa|united states) without (company |visa )?sponsorship\b/i,
  /\bno visa sponsorship\b/i,
  /\bwill not sponsor (visas?|work authorization)\b/i,
  /\bunable to sponsor (visas?|work authorization)\b/i,

  // UK, European, Canadian & Australian Work Permits
  /\bright to work in (the )?(uk|united kingdom|eu|europe|eea|germany|canada|australia)\b/i,
  /\b(uk|eu|canadian|australian) (citizenship|visa|work permit|work authorization|working rights)\b/i,
  /\b(ilr|indefinite leave to remain|settled status|schengen)\b/i,

  // US Pay Frameworks & State Bands (The Affirm pattern)
  /\b(usa? base pay|us base pay|u\.s\. base pay)\b/i,
  /\bbase pay grade\b/i,
  /\bequity grade\b/i,
  /\bbase pay range \([a-z]{2}(?:,\s*[a-z]{2})*\)/i,
  /\b(all other u\.s\. states|other us states|other u\.s\. states)\b/i,
  /\b401\(k\)( matching)?\b/i,

  // Timezone locks that strictly preclude Asia/BD
  /\b(must be in|based in) (est|pst|cst|mst|pt|et|ct)\b/i,
  /\bus timezones? only\b/i,
];

const US_STATE_LOCATION_REGEX =
  /(?:,\s*|\b(?:in|at)\s+)(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b/i;

const US_STATE_NAMES_REGEX =
  /\b(california|texas|new york|washington|north carolina|florida|illinois|virginia|massachusetts|colorado|georgia|pennsylvania|ohio|michigan|new jersey|arizona|tennessee|indiana|maryland|missouri|wisconsin|minnesota|oregon|south carolina|alabama|louisiana|kentucky|oklahoma|connecticut|utah|iowa|nevada|arkansas|mississippi|kansas|new mexico|nebraska|idaho|west virginia|hawaii|new hampshire|maine|montana|rhode island|delaware|south dakota|north dakota|alaska|vermont|wyoming|united states|usa|u\.s\.a\.)\b/i;

const FOREIGN_COUNTRY_NAMES_REGEX =
  /\b(united states|usa|u\.s\.a\.|u\.s\.|canada|united kingdom|uk|u\.k\.|great britain|england|scotland|wales|ireland|germany|deutschland|france|netherlands|holland|spain|italy|portugal|poland|polska|ukraine|romania|czech|switzerland|austria|belgium|sweden|denmark|finland|norway|greece|hungary|bulgaria|croatia|estonia|latvia|lithuania|india|united arab emirates|uae|u\.a\.e\.|dubai|abu dhabi|saudi arabia|qatar|kuwait|bahrain|oman|israel|turkey|singapore|malaysia|indonesia|philippines|vietnam|thailand|japan|south korea|taiwan|hong kong|china|australia|new zealand|nigeria|kenya|egypt|south africa|ghana|brazil|brasil|argentina|colombia|mexico|chile|peru|uruguay|pakistan|sri lanka|nepal)\b/i;

export function isNonBDCountryRestricted(
  location?: string | null,
  country?: string | null
): boolean {
  const locLower = (location || "").toLowerCase();
  const countryLower = (country || "").toLowerCase();
  const combined = `${locLower} ${countryLower}`.trim();

  if (!combined) return false;

  // Worldwide or Bangladesh overrides
  if (
    combined.includes("worldwide") ||
    combined.includes("global") ||
    combined.includes("anywhere") ||
    combined.includes("all countries") ||
    combined.includes("bangladesh") ||
    combined.includes("dhaka") ||
    combined.includes("chattogram") ||
    combined.includes("chittagong") ||
    combined.includes("sylhet") ||
    combined.includes("rajshahi")
  ) {
    return false;
  }

  // 1. Check US state abbreviations (e.g. "Austin, TX", "San Francisco, CA")
  if (US_STATE_LOCATION_REGEX.test(location || "")) {
    return true;
  }

  // 2. Check foreign countries and US states
  if (FOREIGN_COUNTRY_NAMES_REGEX.test(combined) || US_STATE_NAMES_REGEX.test(combined)) {
    return true;
  }

  return false;
}

export function isUSRestrictedLocation(
  location?: string | null,
  country?: string | null
): boolean {
  return isNonBDCountryRestricted(location, country);
}

export function hasGeoExclusionPattern(text: string): boolean {
  if (!text) return false;
  return GEO_EXCLUSION_PATTERNS.some((pat) => pat.test(text));
}

export async function fetchLinkedInFullDescription(url: string): Promise<string | null> {
  const m = url.match(/(\d{8,12})/);
  if (!m) return null;
  const jobId = m[1];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${jobId}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();
    const markupMatch = html.match(
      /<div class="show-more-less-html__markup[^"]*"[^>]*>([\s\S]*?)<\/div>/
    );
    const raw = markupMatch ? markupMatch[1] : html;
    return raw
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return null;
  }
}

export async function fetchGreenhouseFullDescription(url: string): Promise<string | null> {
  try {
    const m = url.match(/boards\.greenhouse\.io\/(?:embed\/job_app\?token=|([^/]+)\/jobs\/)(\d+)/);
    if (!m) return null;
    const compSlug = m[1];
    const jobId = m[2];
    if (!jobId || !compSlug) return null;

    const apiUrl = `https://boards-api.greenhouse.io/v1/boards/${compSlug}/jobs/${jobId}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data.content) {
        return data.content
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
    }
  } catch {}
  return null;
}

export async function fetchLeverFullDescription(url: string): Promise<string | null> {
  try {
    const m = url.match(/jobs\.lever\.co\/([^/]+)\/([a-f0-9-]+)/);
    if (!m) return null;
    const compSlug = m[1];
    const jobId = m[2];
    const apiUrl = `https://api.lever.co/v0/postings/${compSlug}/${jobId}?mode=json`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const combined = [data.descriptionPlain, data.additionalPlain].filter(Boolean).join("\n\n");
      if (combined.length > 50) return combined.trim();
    }
  } catch {}
  return null;
}

export async function fetchGenericWebDescription(url: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();
    if (!html || html.length < 200) return null;

    const cleaned = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<header[\s\S]*?<\/header>/gi, " ");

    const mainMatch = cleaned.match(/<(?:main|article)[^>]*>([\s\S]*?)<\/(?:main|article)>/i);
    const targetHtml = mainMatch ? mainMatch[1] : cleaned;

    const text = targetHtml
      .replace(/<[^>]+>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return text.slice(0, 6000);
  } catch {
    return null;
  }
}

/**
 * Universal multi-platform description enricher:
 * Ensures full job description is present regardless of source platform
 * (LinkedIn, Greenhouse, Lever, RemoteOK, Remotive, WWR, Himalayas, Jobicy, Arc, etc.)
 */
export async function enrichJobDescriptionIfNeeded(job: Job): Promise<string> {
  const currentDesc = job.description || "";
  const url = job.sourceUrl || "";

  // If already comprehensive (> 500 chars) and not boilerplate, use it
  if (
    currentDesc.length >= 500 &&
    !currentDesc.startsWith("Verified LinkedIn opening:") &&
    !currentDesc.startsWith("Direct opening at ") &&
    !currentDesc.startsWith("Direct verified opening at ")
  ) {
    return currentDesc;
  }

  // 1. LinkedIn jobs
  if (job.sourceName === "LinkedIn" || url.includes("linkedin.com")) {
    const fetched = await fetchLinkedInFullDescription(url);
    if (fetched && fetched.length > 100) return fetched;
  }

  // 2. Greenhouse ATS
  if (url.includes("greenhouse.io")) {
    const fetched = await fetchGreenhouseFullDescription(url);
    if (fetched && fetched.length > 100) return fetched;
  }

  // 3. Lever ATS
  if (url.includes("lever.co")) {
    const fetched = await fetchLeverFullDescription(url);
    if (fetched && fetched.length > 100) return fetched;
  }

  // 4. Any other platform or external link if description is sparse
  if (url.startsWith("http") && currentDesc.length < 400) {
    const fetched = await fetchGenericWebDescription(url);
    if (fetched && fetched.length > 150) return fetched;
  }

  return currentDesc;
}

// Job boards that re-post employers' vacancies on LinkedIn under their own name, e.g.
// "Officer - ICT - For SOS Children's Village International - Job ID - 1560556" by "Bdjobs.com"
const AGGREGATOR_POSTER = /^(?:bdjobs(?:\.com)?|nextjobz|jobs?\s?bd|chakri(?:\.com)?|bdjobs today|job circular bd)$/i;
const ORG_MARKER = /\b(?:ltd|limited|plc|bank|school|college|university|group|foundation|international|bangladesh|company|corporation|institute|academy|hospital|organization|organisation|trust|society|services|technologies|solutions|industries)\b/i;

/** Restores the real employer and title for aggregator re-posts so they dedupe against the original. */
export function unwrapAggregatorRepost(job: Job): void {
  if (!AGGREGATOR_POSTER.test((job.company || "").trim())) return;

  const title = job.title.replace(/\s*[-–|,]?\s*job\s*id\s*[:#-]?\s*\d{5,9}\s*$/i, "").trim();

  const forMatch =
    title.match(/^(.*?)\s*(?:[-–]\s*|\(\s*)for\s+(.+?)\)?\s*$/i) || title.match(/^(.*?)\s+for\s+(.+)$/i);
  if (forMatch && forMatch[1].trim().length > 3 && ORG_MARKER.test(forMatch[2])) {
    job.title = forMatch[1].replace(/[\s\-–(]+$/, "").trim();
    job.company = forMatch[2].replace(/[\s.]+$/, "").trim();
  } else {
    job.title = title;
  }
}

// 2. PERSONALIZED ELIGIBILITY (see src/services/alert/*)
//    Seniority, experience, CGPA and degree rules live in eligibility_rules.ts;
//    the candidate's categories live in alert_categories.ts.

/** Runs every deterministic blocker over the job text; returns the first one that fires. */
export function findDeterministicBlocker(job: Job, category?: AlertCategoryId): RuleHit | null {
  const senior = findSeniorTitle(job.title);
  if (senior.blocked) return senior;

  const femaleOnly = findFemaleOnlyBlock(job.title, job.description || "");
  if (femaleOnly.blocked) return femaleOnly;

  const text = `${job.title}\n${job.description || ""}`;
  // PhD / Master's posts state contract lengths ("a 4-year position"), not required experience
  const checks = category === "europe_study" ? [findCgpaBlock, findDegreeMismatch] : [findExperienceBlock, findCgpaBlock, findDegreeMismatch];
  for (const check of checks) {
    const hit = check(text);
    if (hit.blocked) return hit;
  }
  return null;
}

// Wording that suggests a job listed under a foreign country may still take applicants from Dhaka
const OPEN_TO_ABROAD_EVIDENCE =
  /from anywhere|anywhere in the world|world[- ]?wide|\bglobally\b|\bglobal(?:ly)?[- ,(]+remote|\bremote[- ,(]+global|any (?:country|location|time ?zone)|all countries|fully distributed|bangla|bengali|\basia\b|\bapac\b|visa sponsor|sponsorship (?:is )?(?:available|provided|offered)|international (?:applicants|candidates|contractors)|relocation (?:support|assistance|package)|independent contractor/i;

// Locations that name no particular country or city
const OPEN_LOCATION =
  /remote|worldwide|anywhere|global|distributed|home[- ]?based|work from home|\basia\b|\bapac\b|bangladesh|dhaka/i;

// Shorter than this, a description cannot show whether applicants from abroad are accepted
const MIN_CHARS_TO_JUDGE_LOCATION = 600;

/** A named foreign country, or any other specific place ("Mumbai Metropolitan Region"). */
function isSpecificForeignPlace(location?: string | null): boolean {
  const loc = (location || "").trim();
  return !!loc && (isNonBDCountryRestricted(loc, "") || !OPEN_LOCATION.test(loc));
}

/** True when a posting is tied to a foreign place but its description could not be loaded. */
export function isUnverifiedForeignListing(job: Job): boolean {
  return (job.description || "").length < MIN_CHARS_TO_JUDGE_LOCATION && isSpecificForeignPlace(job.location);
}

/** True when a fully fetched posting is tied to a foreign place and never hints that it hires from abroad. */
export function isForeignOnlyListing(job: Job): boolean {
  const description = job.description || "";
  if (description.length < MIN_CHARS_TO_JUDGE_LOCATION || !isSpecificForeignPlace(job.location)) return false;
  return !OPEN_TO_ABROAD_EVIDENCE.test(`${job.title} ${job.location} ${description}`);
}

function isRemoteFriendly(job: Job): boolean {
  const locLower = (job.location || "").toLowerCase();
  const countryLower = (job.country || "").toLowerCase();
  return (
    job.remoteType === "remote" ||
    locLower.includes("remote") ||
    locLower.includes("worldwide") ||
    locLower.includes("anywhere") ||
    locLower.includes("global") ||
    countryLower.includes("worldwide") ||
    countryLower.includes("remote") ||
    job.title.toLowerCase().includes("remote")
  );
}

/** Personal note used when the AI could not write one (e.g. Gemini unavailable for a Bangladesh job). */
function fallbackNote(job: Job, category: AlertCategoryId): string {
  const openToAll = hasAnyBackgroundSignal(`${job.title} ${job.description || ""}`) ? "It is open to any academic background, so your degrees count fully. " : "";
  const notes: Record<AlertCategoryId, string> = {
    ai_ml: "This puts your hands-on LLM, RAG and Python work at the centre of the job, in the fastest-growing and best-paid part of tech. AI engineering experience compounds quickly, so every year here raises your value at home and abroad.",
    software_it: "Your Python, TypeScript and API experience applies from day one here. Strong engineering work in Dhaka is also your springboard to remote and international roles later.",
    cyber_infra: "Security and enterprise IT are short of skilled people in Bangladesh, and your technical background is a strong base. SOC and infrastructure skills stay in demand and well paid worldwide.",
    data_analytics: "Your Pandas, scikit-learn and SQL skills fit this analytics work directly. Data roles are a natural bridge into data science and AI, and every industry is hiring for them.",
    mto_trainee: "MTO and graduate programs are the fast track to leadership in Bangladesh's top banks, telecoms and MNCs, with structured training and steep pay growth. A CS master's with real tech experience stands out in these intakes.",
    banking: "Banking gives you stability, good benefits and a clear promotion ladder, and banks are investing heavily in digital services. Your tech background becomes an edge as banking goes digital.",
    teaching: "Teaching fits your background. It gives steady, respected income while you keep growing your tech skills alongside.",
    revenue_growth: "Revenue skills like paid ads, SEO / GEO and B2B sales are rare among engineers and pay very well. With your AI background you can market and sell technical products better than most.",
    trade_commerce: "Bangladesh's export economy is huge, and people who understand both trade and technology are valuable in it. This builds international business experience that can grow into your own venture.",
    remote_gig: "This is a low-barrier way to earn with your STEM, coding or Bengali skills. AI-training and evaluation work also keeps you close to how modern models are built.",
    europe_study: "A salaried PhD or funded master's pays you to do research in AI, CS or Physics and opens an international career in Europe. Your M.Sc. in CS and practical AI engineering are what research groups look for.",
    open_background: "This is a solid way to earn and gain corporate experience while you keep targeting your main tech goals.",
  };
  return `${openToAll}${notes[category]}`.trim();
}

// ─── TELEGRAM NOTIFICATION SENDER (HTML FORMATTING) ──────────────────────────

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(str: string): string {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

async function sendTelegramMessage(htmlText: string): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) {
    console.error("❌ TELEGRAM_BOT_TOKEN is missing.");
    return false;
  }
  if (!TELEGRAM_CHAT_ID) {
    console.error(
      "❌ TELEGRAM_CHAT_ID is missing! Please set TELEGRAM_CHAT_ID in GitHub Secrets or .env.local"
    );
    return false;
  }

  const endpoint = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: htmlText,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.ok) {
      console.error("Telegram API Error:", data);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Failed to deliver Telegram message:", err);
    return false;
  }
}

export interface ApprovedJob {
  job: Job;
  hash: string;
  category: AlertCategoryId;
  isBD: boolean;
  /** 2–3 sentence personal "why apply" note. */
  note: string;
}

function formatDeadline(deadline?: string | null): string {
  if (!deadline) return "";
  const d = new Date(deadline);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

const SKILL_MATCH_CATEGORIES: AlertCategoryId[] = ["ai_ml", "software_it", "data_analytics", "cyber_infra", "remote_gig", "europe_study"];

function formatJobEntry(entry: ApprovedJob, num: number): string {
  const { job, note, category } = entry;
  const lines: string[] = [];
  lines.push(`<b>${num}. ${escapeHtml(job.title)}</b>`);
  const loc = job.location || (job.remoteType === "remote" ? "Remote" : "Bangladesh");
  lines.push(`🏢 ${escapeHtml(job.company)} · 📍 ${escapeHtml(loc)}`);

  const meta: string[] = [];
  const deadline = formatDeadline(job.deadline);
  if (deadline) meta.push(`⏳ Deadline: ${deadline}`);
  if (job.salaryMin || job.salaryMax) {
    const cur = job.salaryCurrency || "$";
    const range = [job.salaryMin, job.salaryMax].filter(Boolean).join(" - ");
    meta.push(`💰 ${escapeHtml(`${cur} ${range}${job.salaryPeriod === "monthly" ? "/month" : ""}`)}`);
  }
  meta.push(`🌐 ${escapeHtml(job.sourceName || "Job Board")}`);
  lines.push(meta.join(" · "));

  if (note) lines.push(`💡 <i>${escapeHtml(note)}</i>`);
  if (SKILL_MATCH_CATEGORIES.includes(category)) {
    const skills = matchCandidateSkills(`${job.title} ${job.description || ""}`, 4);
    if (skills.length > 0) lines.push(`🧩 Matches: ${escapeHtml(skills.join(", "))}`);
  }
  lines.push(`🔗 <a href="${escapeAttr(job.sourceUrl || "#")}"><b>Apply / View post</b></a>`);
  return lines.join("\n");
}

const TELEGRAM_SAFE_LENGTH = 3800; // Telegram hard limit is 4096 characters

const LOCATION_GROUPS = [
  { id: "bd", banner: "🇧🇩 <b>BANGLADESH JOBS</b>", label: "🇧🇩 Bangladesh", match: (a: ApprovedJob) => a.isBD },
  { id: "intl", banner: "🌍 <b>REMOTE &amp; WORLDWIDE</b>", label: "🌍 Remote &amp; Worldwide", match: (a: ApprovedJob) => !a.isBD },
];

function categoryCounts(jobs: ApprovedJob[]): string {
  return ALERT_CATEGORIES.map((m) => ({ m, n: jobs.filter((a) => a.category === m.id).length }))
    .filter((x) => x.n > 0)
    .map(({ m, n }) => `${m.emoji} ${n}`)
    .join(" · ");
}

/**
 * Bangladesh jobs come first, then Remote & Worldwide (always starting a new message).
 * Within each group jobs are grouped by category; messages are packed up to the length limit.
 */
export function buildTelegramMessages(
  approved: ApprovedJob[],
  options: { queuedForNextRun?: number } = {}
): Array<{ text: string; jobs: ApprovedJob[] }> {
  const groups = LOCATION_GROUPS.map((g) => {
    const jobs: ApprovedJob[] = [];
    for (const meta of ALERT_CATEGORIES) {
      jobs.push(
        ...approved
          .filter((a) => g.match(a) && a.category === meta.id)
          .sort((a, b) => new Date(b.job.postedAt || 0).getTime() - new Date(a.job.postedAt || 0).getTime())
      );
    }
    return { ...g, jobs };
  }).filter((g) => g.jobs.length > 0);

  const summary = groups.map((g) => `${g.label}: <b>${g.jobs.length}</b>  (${categoryCounts(g.jobs)})`).join("\n");
  const legend = ALERT_CATEGORIES.filter((m) => approved.some((a) => a.category === m.id))
    .map((m) => `${m.emoji} ${escapeHtml(m.label)}`)
    .join("\n");
  const header =
    `🎯 <b>JobRadar: ${approved.length} new job${approved.length === 1 ? "" : "s"} you can apply for</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━━\n${summary}\n━━━━━━━━━━━━━━━━━━━━━\n${legend}\n━━━━━━━━━━━━━━━━━━━━━\n`;

  const messages: Array<{ text: string; jobs: ApprovedJob[] }> = [];
  let current = { text: header, jobs: [] as ApprovedJob[] };
  let num = 0;

  groups.forEach((group, gi) => {
    // The Remote & Worldwide group always starts a fresh message
    if (gi > 0 && current.jobs.length > 0) {
      messages.push(current);
      current = { text: "", jobs: [] };
    }
    current.text += `\n${group.banner} (${group.jobs.length})\n`;
    let currentCategory: AlertCategoryId | null = null;

    for (const entry of group.jobs) {
      num++;
      const meta = getCategoryMeta(entry.category);
      const block = formatJobEntry(entry, num);
      const heading = `\n${meta.emoji} <b>${escapeHtml(meta.label.toUpperCase())}</b>\n\n`;

      if (current.jobs.length > 0 && current.text.length + heading.length + block.length + 2 > TELEGRAM_SAFE_LENGTH) {
        messages.push(current);
        current = { text: `${group.banner} <i>(cont.)</i>\n`, jobs: [] };
        currentCategory = null;
      }
      if (entry.category !== currentCategory) {
        current.text += heading;
        currentCategory = entry.category;
      }
      current.text += `${block}\n\n`;
      current.jobs.push(entry);
    }
  });
  if (current.jobs.length > 0) messages.push(current);

  const queued = options.queuedForNextRun || 0;
  const footer =
    `\n━━━━━━━━━━━━━━━━━━━━━\n` +
    (queued > 0 ? `⏭️ <i>${queued} more matching job${queued === 1 ? " is" : "s are"} queued for the next scan.</i>\n` : "") +
    `<i>Next scan in 12 hours.</i>`;

  const total = messages.length;
  return messages.map((m, i) => ({
    jobs: m.jobs,
    text:
      (i > 0 ? `🎯 <b>JobRadar</b> <i>(part ${i + 1}/${total})</i>\n` : "") +
      m.text.trimEnd() +
      (i === total - 1 ? footer : ""),
  }));
}

// ─── DISCOVERY ───────────────────────────────────────────────────────────────

interface PoolJob {
  job: Job;
  origin: string;
  hint?: AlertCategoryId;
}

async function collectTechTrackJobs(): Promise<PoolJob[]> {
  if (SKIP_TECH_TRACKS) {
    console.log("⏭️  --skip-tech: tech-track discovery skipped.");
    return [];
  }
  const profile = buildAlertUserProfile();
  const out: PoolJob[] = [];

  for (let i = 0; i < TECH_TRACKS.length; i += TECH_TRACK_CONCURRENCY) {
    const chunk = TECH_TRACKS.slice(i, i + TECH_TRACK_CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map((track) =>
        runJobDiscovery({
          track,
          countries: ["Bangladesh", "Worldwide", "Remote"],
          limitPerSource: 50,
          profile,
          searchBudgetSec: SEARCH_BUDGET_SEC,
        })
      )
    );
    settled.forEach((s, idx) => {
      const track = chunk[idx];
      if (s.status === "fulfilled") {
        console.log(`   [Tech track] ${track}: ${s.value.jobs.length} jobs`);
        out.push(...s.value.jobs.map((job) => ({ job, origin: `Tech track: ${track}` })));
      } else {
        console.error(`   [Tech track] ${track} failed:`, s.reason);
      }
    });
  }
  return out;
}

async function collectPersonalizedJobs(): Promise<PoolJob[]> {
  const sweeps = await runPersonalizedSweeps({ sinceDays: 14, searchBudgetSec: SEARCH_BUDGET_SEC });
  const out: PoolJob[] = [];
  for (const s of sweeps) {
    const normalized = validateNormalizedJobs([normalizeDiscoveredJob(s.raw)]);
    if (normalized.length > 0) out.push({ job: normalized[0], origin: s.origin, hint: s.hint });
  }
  return out;
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

// ─── MAIN SCAN & ALERT RUNNER ────────────────────────────────────────────────

interface Candidate {
  job: Job;
  hash: string;
  category: AlertCategoryId;
  isBD: boolean;
  origin: string;
}

// At most this many jobs are sent per run; the rest stay unsaved and are picked up by the next run.
// Each location group has its own quota so Bangladesh jobs (which carry deadlines and therefore
// sort first) cannot crowd out remote / worldwide ones. Unused quota passes to the other group.
const MAX_ALERTS_PER_RUN = 60;
const GROUP_QUOTA = { bd: 40, intl: 20 };
const SCREEN_SLICE = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Nearest deadlines first, then oldest postings first so nothing ages out of the 14-day window. */
function priorityCompare(a: Candidate, b: Candidate): number {
  const now = Date.now();
  const deadline = (c: Candidate) => (c.job.deadline ? new Date(c.job.deadline).getTime() : NaN);
  const urgent = (c: Candidate) => {
    const d = deadline(c);
    return !isNaN(d) && d - now < 5 * DAY_MS;
  };
  const ua = urgent(a);
  const ub = urgent(b);
  if (ua !== ub) return ua ? -1 : 1;
  if (ua && ub) return deadline(a) - deadline(b);
  const posted = (c: Candidate) => {
    const p = c.job.postedAt ? new Date(c.job.postedAt).getTime() : NaN;
    return isNaN(p) ? now : p;
  };
  return posted(a) - posted(b);
}

export async function runJobAlertScan() {
  console.log("=================================================");
  console.log("⚡ Starting JobRadar Personalized Scan & Telegram Alert");
  console.log(`🕒 Timestamp: ${new Date().toISOString()}${DRY_RUN ? "  (DRY RUN: nothing will be sent or saved)" : ""}`);
  console.log("=================================================");

  // Fail before scanning: a run that cannot deliver should show up as failed in GitHub Actions
  if (!DRY_RUN && (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID)) {
    throw new Error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in GitHub Secrets or .env.local");
  }

  const { seenHashes, seenUrls, seenContentKeys } = loadNotifiedDatabase();
  console.log(
    `📦 Loaded ${seenHashes.size} hashes, ${seenUrls.size} URLs, and ${seenContentKeys.size} content keys from history.`
  );

  // ── Phase 1: discovery. Personalized sweeps run first: running them alongside the tech tracks
  // made LinkedIn throttle the personalized queries (0 results in testing).
  console.log("\n🔎 [Phase 1a] Personalized sweeps (Bdjobs, LinkedIn, Teletalk, EURAXESS, web & Facebook)...");
  const personal = await collectPersonalizedJobs();
  console.log("\n🔎 [Phase 1b] Tech-track discovery...");
  const tech = await collectTechTrackJobs();
  // Personalized hits first: they carry category hints and richer education text
  const pool = [...personal, ...tech];
  console.log(`   Pool: ${personal.length} personalized + ${tech.length} tech-track jobs.`);

  // Aggregators (e.g. nextjobz) also re-post a direct vacancy under their own name with the bare
  // title; drop those copies when the same title is already in the pool from a real employer.
  const directBdTitles = new Set(
    pool.filter((p) => !AGGREGATOR_POSTER.test(p.job.company.trim()) && isBangladeshJob(p.job)).map((p) => normalizeTitle(p.job.title))
  );

  const rejections = new Map<string, number>();
  const reject = (reason: string, job: Job, verbose = false) => {
    const key = reason.replace(/\(.*?\)|"[^"]*"|\d+(?:\.\d+)?/g, "").replace(/\s+/g, " ").trim();
    rejections.set(key, (rejections.get(key) || 0) + 1);
    if (verbose) console.log(`   🚫 [${reason}] "${job.title}" at ${job.company}`);
  };

  const candidates: Candidate[] = [];
  const runHashes = new Set<string>();
  const runUrls = new Set<string>();
  const runContentKeys = new Set<string>();

  for (const { job, origin, hint } of pool) {
    if (AGGREGATOR_POSTER.test(job.company.trim()) && directBdTitles.has(normalizeTitle(job.title))) {
      continue; // Aggregator copy of a vacancy we already have from the employer
    }
    unwrapAggregatorRepost(job);

    // Filter 0: triple-fingerprint dedup (never notify the same job within 30 days)
    const hash = computeJobHash(job);
    const cleanUrl = normalizeCleanUrl(job.sourceUrl);
    const contentKey = computeContentFingerprint(job);
    if (
      seenHashes.has(hash) || runHashes.has(hash) ||
      (cleanUrl && (seenUrls.has(cleanUrl) || runUrls.has(cleanUrl))) ||
      seenContentKeys.has(contentKey) || runContentKeys.has(contentKey)
    ) {
      continue;
    }

    // Filter 1: genuine vacancy (no articles, guides, listing pages, downloads)
    const jobCheck = isActualJobPosting(job);
    if (!jobCheck.isValid) {
      reject("Not a job posting", job);
      continue;
    }

    // Filter 2: freshness (posted within the last 14 days)
    if (job.postedAt) {
      const postedMs = new Date(job.postedAt).getTime();
      if (!isNaN(postedMs) && Date.now() - postedMs > TWO_WEEKS_MS) {
        reject("Older than 14 days", job);
        continue;
      }
    }
    if (job.deadline) {
      const deadlineMs = new Date(job.deadline).getTime();
      if (!isNaN(deadlineMs) && deadlineMs < Date.now() - DAY_MS) {
        reject("Deadline passed", job);
        continue;
      }
    }

    // Filter 3: one of the candidate's categories
    const decision = classifyAlertCategory(job, hint);
    if (!decision.category) {
      reject(decision.rejection || "No category", job);
      continue;
    }

    // Filter 4: geography: Bangladesh, remote open to Bangladesh, or a Europe PhD / Master's
    const isBD = isBangladeshJob(job);
    if (!isBD && !isRelocationCategory(decision.category)) {
      if (isUSRestrictedLocation(job.location, job.country)) {
        reject("Location restricted to another country", job);
        continue;
      }
      const initText = `${job.title} ${job.location} ${job.country} ${(job.description || "").slice(0, 1500)}`;
      if (hasGeoExclusionPattern(initText)) {
        reject("Geo restriction in description", job);
        continue;
      }
      if (!isRemoteFriendly(job)) {
        reject("Onsite outside Bangladesh", job);
        continue;
      }
    }

    // Filter 5: deterministic blockers (seniority, >4 yrs experience, CGPA ≥ 3.00, degree mismatch)
    const blocker = findDeterministicBlocker(job, decision.category);
    if (blocker) {
      reject(blocker.reason || "Ineligible", job, true);
      continue;
    }

    runHashes.add(hash);
    if (cleanUrl) runUrls.add(cleanUrl);
    runContentKeys.add(contentKey);
    candidates.push({ job, hash, category: decision.category, isBD, origin });
  }

  const byCat = ALERT_CATEGORIES.map((m) => `${m.emoji} ${candidates.filter((c) => c.category === m.id).length}`).join("  ");
  console.log(`\n🧮 ${candidates.length} candidates after rule filters  [${byCat}]`);

  // ── Phase 2 + 3: in priority order, enrich thin descriptions, re-check rules and run the AI
  // eligibility screen (which also writes the personal note), until MAX_ALERTS_PER_RUN are approved.
  // BD jobs fail open when the AI is unavailable; remote / Europe jobs fail closed (deferred).
  const screeningDeadline = RUN_STARTED_AT + SCREENING_DEADLINE_MS;
  const queues = {
    bd: candidates.filter((c) => c.isBD).sort(priorityCompare),
    intl: candidates.filter((c) => !c.isBD).sort(priorityCompare),
  };
  const offsets = { bd: 0, intl: 0 };
  const approved: ApprovedJob[] = [];
  let screened = 0;
  let aiDeferred = 0;
  const rejectedEntries: NotifiedEntry[] = [];
  // Remember screened-out jobs so later runs spend their AI budget on new ones. A thin description
  // (failed fetch) is not trusted, so those jobs are checked again next run.
  const rememberRejection = (c: Candidate) => {
    const structured = /^(Bdjobs|Teletalk)/.test(c.job.sourceName || "");
    if (!structured && (c.job.description || "").length < 400) return;
    rejectedEntries.push({
      hash: c.hash,
      title: c.job.title,
      company: c.job.company,
      sourceUrl: c.job.sourceUrl || "",
      notifiedAt: new Date().toISOString(),
      status: "rejected",
    });
  };
  const approvedIn = (g: "bd" | "intl") => approved.filter((a) => (g === "bd" ? a.isBD : !a.isBD)).length;
  const hasMore = (g: "bd" | "intl") => offsets[g] < queues[g].length;
  // A group's quota grows by whatever the other group can no longer use
  const quotaFor = (g: "bd" | "intl") => {
    const other = g === "bd" ? "intl" : "bd";
    const spare = hasMore(other) ? 0 : Math.max(0, GROUP_QUOTA[other] - approvedIn(other));
    return GROUP_QUOTA[g] + spare;
  };
  const nextGroup = (): "bd" | "intl" | null => {
    const open = (["bd", "intl"] as const).filter((g) => hasMore(g) && approvedIn(g) < quotaFor(g));
    if (open.length === 0) return null;
    // Work on the group furthest from its quota first
    return open.sort((a, b) => approvedIn(a) / quotaFor(a) - approvedIn(b) / quotaFor(b))[0];
  };

  console.log(
    `\n🧠 [Phase 2] Enriching + AI screening in priority order (max ${MAX_ALERTS_PER_RUN} alerts: ${GROUP_QUOTA.bd} Bangladesh + ${GROUP_QUOTA.intl} remote/worldwide)...`
  );
  // The quotas add up to the cap, so nextGroup() ends the loop; a group that overshot must not take the other group's slots
  for (let group = nextGroup(); group && Date.now() < screeningDeadline; group = nextGroup()) {
    const room = Math.max(1, quotaFor(group) - approvedIn(group));
    const slice = queues[group].slice(offsets[group], offsets[group] + Math.min(SCREEN_SLICE, Math.ceil(room * 1.6)));
    offsets[group] += slice.length;
    screened += slice.length;

    await mapWithConcurrency(slice, 4, async (c) => {
      if (/^(Bdjobs|Teletalk)/.test(c.job.sourceName || "")) return; // structured sources already carry requirements
      try {
        const full = await enrichJobDescriptionIfNeeded(c.job);
        if (full && full.length > (c.job.description || "").length) c.job.description = full;
      } catch {}
    });

    const ready: Candidate[] = [];
    for (const c of slice) {
      if (!c.isBD && !isRelocationCategory(c.category) && hasGeoExclusionPattern(c.job.description || "")) {
        reject("Geo restriction in full description", c.job, true);
        rememberRejection(c);
        continue;
      }
      if (!c.isBD && !isRelocationCategory(c.category) && isUnverifiedForeignListing(c.job)) {
        aiDeferred++; // Not saved: checked again next run, when the description may load
        console.log(`   ⏸️  [Location unverified, deferred] "${c.job.title}" at ${c.job.company}`);
        continue;
      }
      if (!c.isBD && !isRelocationCategory(c.category) && isForeignOnlyListing(c.job)) {
        reject("Listed in another country with no sign it hires from abroad", c.job, true);
        rememberRejection(c);
        continue;
      }
      const blocker = findDeterministicBlocker(c.job, c.category);
      if (blocker) {
        reject(blocker.reason || "Ineligible", c.job, true);
        rememberRejection(c);
        continue;
      }
      ready.push(c);
    }

    const verdicts = await screenJobsWithAI(
      ready.map((c) => ({
        key: c.hash,
        title: c.job.title,
        company: c.job.company,
        location: c.job.location,
        category: c.category,
        isBangladesh: c.isBD,
        description: c.job.description || "",
      })),
      { batchSize: 5, deadlineAt: screeningDeadline, delayMs: 300 }
    );

    for (const c of ready) {
      const v = verdicts.get(c.hash) ?? null;
      if (v === null) {
        if (c.isBD) {
          approved.push({ job: c.job, hash: c.hash, category: c.category, isBD: true, note: fallbackNote(c.job, c.category) });
        } else {
          aiDeferred++; // Not saved: re-evaluated next run once the AI is available again
          console.log(`   ⏸️  [AI unavailable, deferred] "${c.job.title}" at ${c.job.company}`);
        }
        continue;
      }
      if (!v.passed) {
        reject(`AI: ${v.reason}`, c.job, true);
        rememberRejection(c);
        continue;
      }
      approved.push({ job: c.job, hash: c.hash, category: c.category, isBD: c.isBD, note: v.note || fallbackNote(c.job, c.category) });
    }
  }

  // Enforce the per-group quotas (a slice can overshoot slightly) and the overall cap
  const bdApproved = approved.filter((a) => a.isBD);
  const intlApproved = approved.filter((a) => !a.isBD);
  const bdTake = Math.min(bdApproved.length, quotaFor("bd"), MAX_ALERTS_PER_RUN);
  const intlTake = Math.min(intlApproved.length, quotaFor("intl"), MAX_ALERTS_PER_RUN - bdTake);
  const toSend = [...bdApproved.slice(0, bdTake), ...intlApproved.slice(0, intlTake)];
  const notScreened = candidates.length - screened;
  const queuedForNextRun = notScreened + (approved.length - toSend.length) + aiDeferred;

  console.log("\n=================================================");
  console.log(
    `🎯 Scan Summary: ${toSend.length} NEW eligible jobs to send (${toSend.filter((a) => a.isBD).length} Bangladesh, ${toSend.filter((a) => !a.isBD).length} remote/worldwide); ` +
      `${screened} screened, ${queuedForNextRun} queued for the next run.`
  );
  for (const meta of ALERT_CATEGORIES) {
    const n = toSend.filter((a) => a.category === meta.id).length;
    if (n > 0) console.log(`   ${meta.emoji} ${meta.label}: ${n}`);
  }
  const topRejections = Array.from(rejections.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (topRejections.length > 0) {
    console.log("   Top rejection reasons:");
    for (const [reason, n] of topRejections) console.log(`     - ${reason}: ${n}`);
  }
  console.log(`   Elapsed: ${((Date.now() - RUN_STARTED_AT) / 60000).toFixed(1)} min`);
  console.log("=================================================");

  if (toSend.length === 0) {
    console.log("🔇 No new qualifying jobs found this cycle. Remaining silent.");
    if (!DRY_RUN && rejectedEntries.length > 0) saveNotifiedHashes(rejectedEntries);
    return;
  }

  // ── Phase 4: deliver grouped Telegram messages (Bangladesh first); persist only what was delivered
  const messages = buildTelegramMessages(toSend, { queuedForNextRun });
  const successfullySentEntries: NotifiedEntry[] = [];

  for (let i = 0; i < messages.length; i++) {
    const { text, jobs } = messages[i];
    if (DRY_RUN) {
      console.log(`\n────────── Telegram message ${i + 1}/${messages.length} (${text.length} chars, ${jobs.length} jobs) ──────────\n${text}`);
      continue;
    }

    console.log(`📤 Dispatching message ${i + 1}/${messages.length} (${jobs.length} jobs) to Telegram...`);
    const sent = await sendTelegramMessage(text);
    if (sent) {
      for (const a of jobs) {
        successfullySentEntries.push({
          hash: a.hash,
          title: a.job.title,
          company: a.job.company,
          sourceUrl: a.job.sourceUrl,
          notifiedAt: new Date().toISOString(),
        });
      }
    } else {
      console.warn(`⚠️ Telegram dispatch failed for message ${i + 1}. Check bot token / chat ID.`);
    }

    // Small delay between messages to respect rate limits
    if (i < messages.length - 1) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  if (DRY_RUN) {
    const previewFile = process.env.ALERT_PREVIEW_FILE;
    if (previewFile) {
      fs.writeFileSync(previewFile, messages.map((m) => m.text).join("\n\n════════════════════\n\n"), "utf-8");
      console.log(`\n📝 Preview written to ${previewFile}`);
    }
    console.log("\n🧪 Dry run: no messages sent, notified_jobs.json unchanged.");
    return;
  }

  // Persist jobs that were actually delivered, plus screened-out ones so they are not re-checked
  if (successfullySentEntries.length > 0 || rejectedEntries.length > 0) {
    saveNotifiedHashes([...successfullySentEntries, ...rejectedEntries]);
    console.log(
      `💾 Saved ${successfullySentEntries.length} sent and ${rejectedEntries.length} screened-out job hashes to notified_jobs.json.`
    );
  } else {
    console.log("ℹ️ No new hashes saved (messages were not delivered or TELEGRAM_CHAT_ID not configured).");
  }
}

// Direct execution when invoked from CLI
if (require.main === module || process.argv[1]?.includes("job_alert")) {
  runJobAlertScan()
    .then(() => {
      console.log("✅ Alert scan complete.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("❌ Fatal error in alert scan:", err);
      process.exit(1);
    });
}
