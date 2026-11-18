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

import { runJobDiscovery } from "../src/services/jobs/fetcher";
import { getStoredProfile } from "../src/lib/storage";
import { Job, RoleCategory } from "@/types/job";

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

function loadNotifiedHashes(): Set<string> {
  if (!fs.existsSync(NOTIFIED_FILE)) return new Set();
  try {
    const raw = fs.readFileSync(NOTIFIED_FILE, "utf-8");
    const list: NotifiedEntry[] = JSON.parse(raw);
    const now = Date.now();
    // Only load active hashes not older than 30 days
    return new Set(
      list
        .filter((item) => {
          if (!item.notifiedAt) return true;
          const age = now - new Date(item.notifiedAt).getTime();
          return isNaN(age) || age < MAX_HASH_AGE_MS;
        })
        .map((item) => item.hash)
    );
  } catch {
    return new Set();
  }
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

function computeJobHash(job: Job): string {
  const cleanUrl = (job.sourceUrl || "").split("?")[0].toLowerCase().trim();
  const normTitle = (job.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const normCompany = (job.company || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return crypto
    .createHash("sha256")
    .update(`${cleanUrl}|${normTitle}|${normCompany}`)
    .digest("hex");
}

// ─── FILTERS: GEO, SENIORITY, ROLE ───────────────────────────────────────────

// 1. GEO-ELIGIBILITY: "Remote does not mean Worldwide"
const GEO_EXCLUSION_PATTERNS = [
  /\b(us only|usa only|united states only|u\.s\. only)\b/i,
  /\b(eu only|europe only|eea only|uk only|united kingdom only)\b/i,
  /\b(americas only|north america only|latam only)\b/i,
  /\b(canada only|australia only|germany only)\b/i,
  /\bmust (reside|be located|live) in (the )?(us|usa|united states|uk|europe|canada)\b/i,
  /\bus citizenship required\b/i,
  /\b(w2 only|c2c only)\b/i,
  /\bwork authorization in (the )?(us|usa|united states|eu|uk)\b/i,
];

function isGeoEligible(job: Job): boolean {
  const loc = (job.location || "").toLowerCase();
  const country = (job.country || "").toLowerCase();
  const desc = (job.description || "").toLowerCase();
  const fullGeoText = `${loc} ${country} ${desc.slice(0, 1500)}`;

  // If explicitly Bangladesh or Dhaka, 100% eligible
  if (loc.includes("bangladesh") || loc.includes("dhaka") || country.includes("bangladesh")) {
    return true;
  }

  // If restricted to specific foreign countries, reject
  for (const pattern of GEO_EXCLUSION_PATTERNS) {
    if (pattern.test(fullGeoText)) {
      return false;
    }
  }

  // Must be marked Remote, Worldwide, Anywhere, Global, or have no restriction
  const isWorldwide =
    loc.includes("worldwide") ||
    loc.includes("anywhere") ||
    loc.includes("global") ||
    country.includes("worldwide") ||
    country.includes("remote");

  const isRemote =
    job.remoteType === "remote" ||
    loc.includes("remote") ||
    job.title.toLowerCase().includes("remote");

  return isWorldwide || isRemote || loc.trim() === "";
}

// 2. SENIORITY FILTER (Candidate is a Junior / 2 yrs experience)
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

function isTooSenior(job: Job): boolean {
  const titleLower = job.title.toLowerCase();

  // Explicit senior keywords in title
  if (SENIOR_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    return true;
  }

  // Explicit experience requirement of 4+ or 5+ years
  if (job.experienceMin !== null && job.experienceMin !== undefined && job.experienceMin >= 4) {
    return true;
  }

  // Check description for 5+ / 7+ / 8+ years required
  const descLower = (job.description || "").toLowerCase();
  const seniorExpPattern = /\b([4-9]|\d{2})\+?\s*years?(?:\s*of)?\s*(?:experience|exp)\b/i;
  const match = descLower.match(seniorExpPattern);
  if (match) {
    const years = parseInt(match[1], 10);
    if (years >= 4) return true;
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
  const seenHashes = loadNotifiedHashes();
  console.log(`📦 Loaded ${seenHashes.size} previously notified job fingerprints.`);

  const qualifyingJobs: Job[] = [];
  const newHashesToSave: NotifiedEntry[] = [];
  const successfullySentEntries: NotifiedEntry[] = [];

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
        // Filter 1: Govt / Teaching / Non-tech exclusions
        if (isUnwantedRole(job)) continue;

        // Filter 2: Seniority exclusion (reject Senior / Lead / 4+ yrs)
        if (isTooSenior(job)) continue;

        // Filter 3: Geo-eligibility (Bangladesh OR genuinely hireable Remote)
        if (!isGeoEligible(job)) continue;

        // Filter 4: Strict Age Check — reject any job posted > 14 days ago (2 weeks)
        if (job.postedAt) {
          const postedMs = new Date(job.postedAt).getTime();
          if (!isNaN(postedMs)) {
            const ageMs = Date.now() - postedMs;
            if (ageMs > TWO_WEEKS_MS) continue; // Skip stale jobs older than 2 weeks
          }
        }

        // Filter 5: Deduplication check
        const hash = computeJobHash(job);
        if (seenHashes.has(hash)) continue;

        // Passed all checks!
        seenHashes.add(hash);
        qualifyingJobs.push(job);
        newHashesToSave.push({
          hash,
          title: job.title,
          company: job.company,
          sourceUrl: job.sourceUrl,
          notifiedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.error(`Error scanning track ${track}:`, err);
    }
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

    msg += `━━━━━━━━━━━━━━━━━━━━━\n<i>Next scan in 8 hours.</i>`;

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
