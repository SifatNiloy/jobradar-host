import { normalizeForRules, RuleHit } from "./eligibility_rules";

/** Only postings this recent are alerted. */
export const MAX_POST_AGE_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * LinkedIn post ids are time-ordered: the bits above the lowest 22 are the creation time in
 * milliseconds. This dates a post exactly, whatever a search result claims.
 */
export function linkedInPostDate(url: string): Date | null {
  const m = (url || "").match(/linkedin\.com\/(?:posts|feed\/update)\/\S*?(?:activity|share|ugcpost)[-:](\d{19})/i);
  if (!m) return null;
  return new Date(Number(BigInt(m[1]) >> BigInt(22)));
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const BANGLA_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|" +
  `${BANGLA_MONTHS.join("|")})`;
const DEADLINE_LABEL =
  "(?:application deadline|deadline(?: for applications?)?|last date(?: (?:of|for|to))?(?: (?:application|apply|applying|submission))?|" +
  "apply (?:by|before|within)|closing date|applications? close[sd]?(?: on)?|আবেদনের শেষ (?:তারিখ|সময়))";
// "28 February 2026", "February 28, 2026", "2026-02-28" or "28/02/2026"
const DATE =
  `(?:(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${MONTH}[\\s,'-]+(\\d{4})|${MONTH}[\\s-]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,-]+(\\d{4})|` +
  "(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4}))";
const DEADLINE = new RegExp(`${DEADLINE_LABEL}[^0-9a-z\\u0980-\\u09ff]{0,12}(?:is |on )?${DATE}`);
const DEADLINE_WITH_MONTH_FIRST = new RegExp(`${DEADLINE_LABEL}\\W{0,12}(?:is |on )?${MONTH}[\\s-]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,-]+(\\d{4})`);

function monthIndex(name: string): number {
  const bangla = BANGLA_MONTHS.indexOf(name);
  return bangla >= 0 ? bangla : MONTHS.indexOf(name.slice(0, 3));
}

function toDate(year: string, month: number, day: string): Date | null {
  const y = Number(year);
  const d = Number(day);
  if (month < 0 || month > 11 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  return new Date(Date.UTC(y, month, d));
}

/** The application deadline written in the posting text, if there is one with a year. */
export function findStatedDeadline(text: string): Date | null {
  const normalized = normalizeForRules(text);

  const monthFirst = normalized.match(DEADLINE_WITH_MONTH_FIRST);
  if (monthFirst) return toDate(monthFirst[3], monthIndex(monthFirst[1]), monthFirst[2]);

  const m = normalized.match(DEADLINE);
  if (!m) return null;
  if (m[1]) return toDate(m[3], monthIndex(m[2]), m[1]);
  if (m[4]) return toDate(m[6], monthIndex(m[4]), m[5]);
  if (m[7]) return toDate(m[7], Number(m[8]) - 1, m[9]);
  return toDate(m[12], Number(m[11]) - 1, m[10]);
}

/**
 * Rejects old and expired postings. A posting that cannot be shown to be recent (no publication
 * date and no upcoming deadline) is rejected too: search engines return posts from months ago.
 */
export function findStaleBlock(
  job: { title: string; description?: string | null; sourceUrl?: string | null; postedAt?: string | null; deadline?: string | null },
  now = Date.now()
): RuleHit {
  const hit = (reason: string, evidence: string): RuleHit => ({ blocked: true, reason, evidence });

  const posted = linkedInPostDate(job.sourceUrl || "") ?? (job.postedAt ? new Date(job.postedAt) : null);
  const postedMs = posted ? posted.getTime() : NaN;
  if (!isNaN(postedMs) && now - postedMs > MAX_POST_AGE_DAYS * DAY_MS) {
    return hit(`Older than ${MAX_POST_AGE_DAYS} days`, new Date(postedMs).toISOString().slice(0, 10));
  }

  const listed = job.deadline ? new Date(job.deadline) : null;
  const deadline = listed && !isNaN(listed.getTime()) ? listed : findStatedDeadline(`${job.title}\n${job.description || ""}`);
  if (deadline && deadline.getTime() < now - DAY_MS) {
    return hit("Deadline passed", deadline.toISOString().slice(0, 10));
  }

  if (isNaN(postedMs) && !deadline) return hit("No posting date", job.sourceUrl || "");
  return { blocked: false };
}
