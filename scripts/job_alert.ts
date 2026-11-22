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

import { runJobDiscovery } from "../src/services/jobs/fetcher";
import { getStoredProfile } from "../src/lib/storage";
import { Job, RoleCategory } from "@/types/job";
import { verifyJobSuitabilityWithAI } from "../src/services/ai/gemini";
import { isActualJobPosting } from "../src/services/jobs/job_verifier";

// ─── CONFIGURATION & ENVIRONMENT ─────────────────────────────────────────────

const TELEGRAM_BOT_TOKEN =
  process.env.TELEGRAM_BOT_TOKEN || "REDACTED_TOKEN";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "";

const DATA_DIR = path.join(process.cwd(), "data");
const NOTIFIED_FILE = path.join(DATA_DIR, "notified_jobs.json");

// Target tracks requested by the user
const TARGET_TRACKS: RoleCategory[] = [
  "software_engineering",
  "ai_engineering",
  "machine_learning",
  "data_engineering",
];

interface NotifiedEntry {
  hash: string;
  title: string;
  company: string;
  sourceUrl: string;
  notifiedAt: string;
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

export function normalizeCleanUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  try {
    const u = new URL(rawUrl);
    return `${u.protocol}//${u.host}${u.pathname}`.toLowerCase().replace(/\/+$/, "");
  } catch {
    return (rawUrl || "").split("?")[0].split("#")[0].toLowerCase().trim().replace(/\/+$/, "");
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

// 2. SENIORITY FILTER (Candidate is a Junior / 2 yrs experience, Max 4 years allowed)
const SENIOR_TITLE_KEYWORDS = [
  "senior",
  "sr.",
  "sr ",
  "lead",
  "principal",
  "staff",
  "architect",
  "director",
  "head of",
  "vice president",
  "vp ",
  "manager",
  "chief",
];

const SENIOR_EXPERIENCE_PATTERNS = [
  // 5+ years, 6+ yrs, 10+ years with optional intervening words: 'professional', 'relevant', 'hands-on', 'industry', 'engineering'
  /\b([5-9]|\d{2})\+?\s*(?:-\s*\d+\s*)?years?(?:\s+of)?(?:\s+[a-z/&-]+){0,4}\s+(?:experience|exp|background)\b/i,
  // minimum of 5 years / at least 5 years
  /\b(?:minimum|at least)\s+(?:of\s+)?([5-9]|\d{2})\+?\s*years?\b/i,
  // 5+ years in / working with / building
  /\b([5-9]|\d{2})\+?\s*years?\s+(?:in|with|building|working with|developing)\b/i,
  // Ranges starting from 4+ or 5+: 4-6 years, 5-7 years, 5 to 8 years
  /\b(?:[5-9]|\d{2})\s*(?:to|-)\s*\d+\s*years?(?:\s+of)?\s*(?:experience|exp)?\b/i,
  /\b4\s*(?:to|-)\s*(?:[6-9]|\d{2})\s*years?(?:\s+of)?\s*(?:experience|exp)?\b/i,
  // Explicit senior roles in text
  /\b(senior|lead|principal|staff)\s+(?:software|ai|data|ml|frontend|backend|fullstack|systems?)\s+(?:engineer|developer|scientist)\b/i,
];

export function isTooSenior(job: Job): boolean {
  const titleLower = (job.title || "").toLowerCase();

  // Explicit senior keywords in title
  if (SENIOR_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return true;
  }

  // Explicit experience requirement of 4+ or 5+ years in metadata
  if (job.experienceMin !== null && job.experienceMin !== undefined && job.experienceMin >= 4) {
    return true;
  }

  // Check description against experience patterns
  const desc = job.description || "";
  if (SENIOR_EXPERIENCE_PATTERNS.some((pat) => pat.test(desc))) {
    return true;
  }

  return false;
}

// 3. ROLE FILTER (Exclude Govt, Teaching, Non-Tech)
const NON_TECH_EXCLUSIONS = [
  "teacher",
  "lecturer",
  "professor",
  "faculty",
  "instructor",
  "bcs",
  "govt",
  "government",
  "ministry",
  "directorate",
  "cadre",
  "accountant",
  "marketing",
  "sales executive",
  "customer support",
  "customer service",
  "cashier",
  "teller",
  "nurse",
  "receptionist",
  "audio engineer",
  "audio technician",
  "sound engineer",
  "sound technician",
  "acoustic engineer",
  "recording engineer",
  "hardware engineer",
  "chemical engineer",
  "civil engineer",
  "mechanical engineer",
  "electrical technician",
  "structural engineer",
  "materials engineer",
  "petroleum engineer",
  "mining engineer",
  "marine engineer",
  "field service engineer",
];

function isUnwantedRole(job: Job): boolean {
  const titleLower = job.title.toLowerCase();
  return NON_TECH_EXCLUSIONS.some((kw) => titleLower.includes(kw));
}

// ─── TELEGRAM NOTIFICATION SENDER (HTML FORMATTING) ──────────────────────────

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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

// ─── MAIN SCAN & ALERT RUNNER ────────────────────────────────────────────────

export async function runJobAlertScan() {
  console.log("=================================================");
  console.log("⚡ Starting JobRadar Deep Job Scan & Alert Engine");
  console.log(`🕒 Timestamp: ${new Date().toISOString()}`);
  console.log("=================================================");

  const profile = await getStoredProfile();
  const { seenHashes, seenUrls, seenContentKeys } = loadNotifiedDatabase();
  console.log(
    `📦 Loaded ${seenHashes.size} hashes, ${seenUrls.size} URLs, and ${seenContentKeys.size} content keys from history.`
  );

  const candidatePool: Array<{ job: Job; hash: string; preApproved: boolean }> = [];
  const candidateHashesInCurrentRun = new Set<string>();
  const candidateUrlsInCurrentRun = new Set<string>();
  const candidateContentKeysInCurrentRun = new Set<string>();

  for (const track of TARGET_TRACKS) {
    console.log(`\n🔎 [Phase 1] Scanning track: "${track}" across 15+ platforms...`);
    try {
      const discovery = await runJobDiscovery({
        track,
        countries: ["Bangladesh", "Worldwide", "Remote"],
        limitPerSource: 50,
        profile,
      });

      console.log(`   Found ${discovery.jobs.length} raw jobs in track "${track}".`);

      for (const job of discovery.jobs) {
        // Filter 0: Triple-Fingerprint Deduplication check (Never notify same job within 30 days)
        const hash = computeJobHash(job);
        const cleanUrl = normalizeCleanUrl(job.sourceUrl);
        const contentKey = computeContentFingerprint(job);

        if (
          seenHashes.has(hash) ||
          candidateHashesInCurrentRun.has(hash) ||
          (cleanUrl && seenUrls.has(cleanUrl)) ||
          (cleanUrl && candidateUrlsInCurrentRun.has(cleanUrl)) ||
          seenContentKeys.has(contentKey) ||
          candidateContentKeysInCurrentRun.has(contentKey)
        ) {
          continue;
        }

        // Filter 0.5: Real Job Vacancy Verification (Reject articles, blogs, guides, software downloads, marketing)
        const jobCheck = isActualJobPosting(job);
        if (!jobCheck.isValid) {
          console.log(`   🚫 [Non-Job Rejected] "${job.title}" at ${job.company} (${job.sourceUrl}) -> ${jobCheck.reason}`);
          continue;
        }

        // Filter 1: Govt / Teaching / Non-tech exclusions
        if (isUnwantedRole(job)) continue;

        // Filter 2: Seniority exclusion (reject Senior / Lead / 4+ yrs)
        if (isTooSenior(job)) continue;

        // Filter 3: Strict Age Check — reject any job posted > 14 days ago (2 weeks)
        if (job.postedAt) {
          const postedMs = new Date(job.postedAt).getTime();
          if (!isNaN(postedMs)) {
            const ageMs = Date.now() - postedMs;
            if (ageMs > TWO_WEEKS_MS) continue; // Skip stale jobs older than 2 weeks
          }
        }

        // Filter 4: Bangladesh Fast-Path (Guaranteed BD local, 0 AI tokens)
        if (isFastPathBDEligible(job)) {
          candidateHashesInCurrentRun.add(hash);
          if (cleanUrl) candidateUrlsInCurrentRun.add(cleanUrl);
          candidateContentKeysInCurrentRun.add(contentKey);
          candidatePool.push({ job, hash, preApproved: true });
          continue;
        }

        // Filter 5: Fast Deterministic Geo Exclusion
        // Rejects US-restricted locations (e.g. Charlotte, NC; San Francisco, CA; United States)
        if (isUSRestrictedLocation(job.location, job.country)) {
          continue;
        }

        // Rejects explicit exclusion patterns in title/location/initial snippet
        const initText = `${job.title} ${job.location} ${job.country} ${(job.description || "").slice(0, 1500)}`;
        if (hasGeoExclusionPattern(initText)) {
          continue;
        }

        // Must be marked Remote, Worldwide, Anywhere, Global, or have no restriction
        const locLower = (job.location || "").toLowerCase();
        const countryLower = (job.country || "").toLowerCase();
        const isRemote =
          job.remoteType === "remote" ||
          locLower.includes("remote") ||
          locLower.includes("worldwide") ||
          locLower.includes("anywhere") ||
          locLower.includes("global") ||
          countryLower.includes("worldwide") ||
          countryLower.includes("remote") ||
          job.title.toLowerCase().includes("remote");

        if (!isRemote) {
          continue;
        }

        // Candidate passed fast filters! Add to evaluation pool
        candidateHashesInCurrentRun.add(hash);
        if (cleanUrl) candidateUrlsInCurrentRun.add(cleanUrl);
        candidateContentKeysInCurrentRun.add(contentKey);
        candidatePool.push({ job, hash, preApproved: false });
      }
    } catch (err) {
      console.error(`Error scanning track ${track}:`, err);
    }
  }

  console.log("\n=================================================");
  console.log(`🧠 [Phase 2] Evaluating ${candidatePool.length} candidates for Bangladesh eligibility...`);
  console.log("=================================================");

  const qualifyingJobs: Job[] = [];
  const newHashesToSave: NotifiedEntry[] = [];
  const successfullySentEntries: NotifiedEntry[] = [];

  for (const candidate of candidatePool) {
    const { job, hash, preApproved } = candidate;

    if (preApproved) {
      console.log(`   ⚡ [Fast-Path BD] Approved: "${job.title}" at ${job.company} (${job.location})`);
      seenHashes.add(hash);
      const cleanUrl = normalizeCleanUrl(job.sourceUrl);
      if (cleanUrl) seenUrls.add(cleanUrl);
      seenContentKeys.add(computeContentFingerprint(job));
      qualifyingJobs.push(job);
      newHashesToSave.push({
        hash,
        title: job.title,
        company: job.company,
        sourceUrl: job.sourceUrl,
        notifiedAt: new Date().toISOString(),
      });
      continue;
    }

    // 1. Fetch full description if LinkedIn or short boilerplate
    const fullDesc = await enrichJobDescriptionIfNeeded(job);
    job.description = fullDesc;

    // 2a. Re-check regex geo exclusion on full description
    if (hasGeoExclusionPattern(fullDesc)) {
      console.log(`   🚫 [Geo Regex Rejection] "${job.title}" at ${job.company} -> contains US/EU geo restriction`);
      continue;
    }

    // 2b. Re-check seniority on full description (Max 4 years allowed)
    if (isTooSenior(job)) {
      console.log(`   🚫 [Seniority Regex Rejection] "${job.title}" at ${job.company} -> requires >4 years experience`);
      continue;
    }

    // 3. Gemini AI Deep Verification (Both Geo BD-eligibility AND Seniority <= 4 yrs)
    console.log(`   🤖 [Gemini AI Evaluating] "${job.title}" at ${job.company}...`);
    const aiVerdict = await verifyJobSuitabilityWithAI({
      title: job.title,
      company: job.company,
      location: job.location,
      description: fullDesc,
      sourceUrl: job.sourceUrl,
    });

    if (!aiVerdict.passed || aiVerdict.isJobVacancy === false || !aiVerdict.isBDEligible || !aiVerdict.isSeniorityAppropriate) {
      console.log(`   🚫 [Gemini AI Rejection] "${job.title}" at ${job.company} -> ${aiVerdict.reason}`);
      continue;
    }

    console.log(`   ✅ [Gemini AI Approved] "${job.title}" at ${job.company} -> ${aiVerdict.reason}`);
    seenHashes.add(hash);
    const cleanUrl = normalizeCleanUrl(job.sourceUrl);
    if (cleanUrl) seenUrls.add(cleanUrl);
    seenContentKeys.add(computeContentFingerprint(job));
    qualifyingJobs.push(job);
    newHashesToSave.push({
      hash,
      title: job.title,
      company: job.company,
      sourceUrl: job.sourceUrl,
      notifiedAt: new Date().toISOString(),
    });

    // Small rate-limit delay between AI evaluations (200ms)
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log("\n=================================================");
  console.log(`🎯 Scan Summary: ${qualifyingJobs.length} NEW eligible jobs found.`);
  console.log("=================================================");

  // If NO new jobs found: Stay silent (User's explicit choice)
  if (qualifyingJobs.length === 0) {
    console.log("🔇 No new qualifying jobs found this cycle. Remaining silent.");
    return;
  }

  // Sort newest first
  qualifyingJobs.sort(
    (a, b) =>
      new Date(b.postedAt || "1970-01-01").getTime() -
      new Date(a.postedAt || "1970-01-01").getTime()
  );

  // Send in batches of 10 jobs per message to respect Telegram's 4096 character limit
  const BATCH_SIZE = 10;
  const totalBatches = Math.ceil(qualifyingJobs.length / BATCH_SIZE);

  for (let b = 0; b < totalBatches; b++) {
    const batch = qualifyingJobs.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    const startIdx = b * BATCH_SIZE + 1;

    let msg = `🎯 <b>JobRadar Alert: ${qualifyingJobs.length} New Job${
      qualifyingJobs.length > 1 ? "s" : ""
    } Found!</b>`;
    if (totalBatches > 1) {
      msg += ` <i>(Batch ${b + 1}/${totalBatches})</i>`;
    }
    msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `🏷️ <b>Tracks:</b> SWE • AI • ML • Data Eng\n`;
    msg += `📍 <b>Geo:</b> Bangladesh & Worldwide Remote\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    batch.forEach((job, idx) => {
      const num = startIdx + idx;
      const title = escapeHtml(job.title);
      const company = escapeHtml(job.company);
      const loc = escapeHtml(job.location || (job.remoteType === "remote" ? "Remote" : "Bangladesh"));
      const source = escapeHtml(job.sourceName || "Job Board");
      const url = job.sourceUrl || "#";

      msg += `<b>${num}. ${title}</b>\n`;
      msg += `🏢 <b>Company:</b> ${company}\n`;
      msg += `📍 <b>Location:</b> ${loc}\n`;
      if (job.salaryMin || job.salaryMax) {
        msg += `💰 <b>Salary:</b> ${job.salaryCurrency || "$"}${job.salaryMin || ""}${
          job.salaryMax ? ` - ${job.salaryMax}` : ""
        } /yr\n`;
      }
      msg += `🌐 <b>Source:</b> ${source}\n`;
      msg += `🔗 <a href="${url}"><b>👉 Apply Direct Link</b></a>\n\n`;
    });

    msg += `━━━━━━━━━━━━━━━━━━━━━\n<i>Next scan in 6 hours.</i>`;

    console.log(`📤 Dispatching batch ${b + 1}/${totalBatches} (${batch.length} jobs) to Telegram...`);
    const sent = await sendTelegramMessage(msg);
    if (sent) {
      // Only register hashes as notified if successfully sent to Telegram
      for (const job of batch) {
        const hash = computeJobHash(job);
        const match = newHashesToSave.find((h) => h.hash === hash);
        if (match) successfullySentEntries.push(match);
      }
    } else {
      console.warn(`⚠️ Telegram dispatch failed for batch ${b + 1}. Check bot token / chat ID.`);
    }

    // Small delay between batches to respect rate limits
    if (b < totalBatches - 1) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // Persist updated hash list to disk ONLY for actually notified jobs
  if (successfullySentEntries.length > 0) {
    saveNotifiedHashes(successfullySentEntries);
    console.log(`💾 Successfully saved ${successfullySentEntries.length} new job hashes to notified_jobs.json.`);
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
