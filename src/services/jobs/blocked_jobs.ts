import { findExperienceBlock, findFemaleOnlyBlock, normalizeForRules, RuleHit } from "../alert/eligibility_rules";

/**
 * Jobs the user never wants to see, on the web dashboard or in the Telegram alert:
 * SME Careers postings, sales / marketing and customer service / support roles, female-only
 * postings, jobs that require 4 or more years of experience, and jobs whose highest stated
 * salary is below MIN_MONTHLY_SALARY_BDT. Stored data is not deleted; these jobs are only hidden.
 */

export const MIN_MONTHLY_SALARY_BDT = 18000;

export interface ScreenableJob {
  title: string;
  company?: string | null;
  description?: string | null;
  location?: string | null;
  country?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  /** A free-text salary field such as "Tk. 12,000 - 15,000" or "National Pay Scale Grade 9". */
  salaryText?: string | null;
}

// ─── Blocked platforms ───────────────────────────────────────────────────────

// "SME" alone is not enough: banks hire for "SME Banking" (small and medium enterprises)
const SME_CAREERS = /\bsme[\s._-]*careers?\b/i;

function isBlockedPlatform(job: ScreenableJob): boolean {
  return [job.company, job.title, job.sourceName, job.sourceUrl].some((v) => SME_CAREERS.test(v || ""));
}

// ─── Sales and marketing roles (judged by the title) ─────────────────────────

// Organisation and tax names that contain the words without describing the role
const NOT_A_SALES_WORD = /point[\s-]of[\s-]sales?|sales tax|agricultural marketing|কৃষি বিপণন/g;

// "Engineer" titles that are still sales or marketing work
const SALES_ENGINEERING = /\b(?:pre[\s-]?sales|sales engineer\w*|(?:technical|growth|product) marketing)\b/;

const SALES_OR_MARKETING = new RegExp(
  [
    "\\b(?:tele[\\s-]?|re)?sales?\\b",
    "\\bsales(?:man|men|girl|boy|person|people|force (?:executive|officer))\\b",
    "marketing|\\bmarketers?\\b",
    "business development|\\b(?:bdm|bde|bdr|sdr)\\b",
    "\\baccount (?:executive|manager)\\b|\\bkey accounts?\\b",
    "\\bseo\\b|search engine optimi[sz]|generative engine optimi[sz]|\\bppc\\b|paid (?:ads|media|social|search)|media buy(?:er|ing)",
    "\\b(?:lead|demand) generation\\b|\\bgrowth (?:hacker|marketer|manager|lead|executive|associate|specialist|officer)\\b",
    "\\bbrand (?:manager|executive|officer|promoter|ambassador|associate|specialist|strategist)\\b",
    "\\bsocial media (?:manager|executive|specialist|coordinator|strategist|officer|intern)\\b|\\bcopy ?writer\\b",
    "\\bpartnerships? (?:manager|executive|lead|specialist|associate|officer)\\b",
    "\\bterritory (?:manager|officer|executive|in[\\s-]?charge)\\b|\\b(?:tso|mpo)\\b",
    "\\bmedical (?:promotion|representative|information officer)\\b",
    "সেলস|বিক্রয়|বিক্রয়|মার্কেটিং|বিপণন|বাজারজাত",
  ].join("|")
);

// A developer or data scientist working on a sales / marketing product is not a sales job
const TECHNICAL_TITLE = /\b(?:developer|engineer(?:ing)?|programmer|scientist|data analyst)\b/;

function isSalesOrMarketing(title: string): boolean {
  const t = normalizeForRules(title).replace(NOT_A_SALES_WORD, " ");
  if (SALES_ENGINEERING.test(t)) return true;
  return SALES_OR_MARKETING.test(t) && !TECHNICAL_TITLE.test(t);
}

// ─── Customer service and customer support roles (judged by the title) ───────

const CUSTOMER_SERVICE = new RegExp(
  [
    "\\bcustomers?\\s*(?:service|support|care|success|experience|relations?|satisfaction|happiness)\\b",
    "\\bclients?\\s*(?:service|support|care|relations?|servicing)\\b",
    "\\b(?:call|contact|customer)\\s*cent(?:er|re)\\b|\\bhelp\\s*line\\b|\\bhotline\\b",
    "\\b(?:live\\s*)?chat\\s*(?:support|agent|operator|executive|representative)\\b",
    "\\bsupport\\s*(?:agent|representative|rep|associate)\\b|\\b(?:cs|cx)\\s*(?:executive|agent|officer|representative|associate)\\b",
    "গ্রাহক\\s*সেবা|কাস্টমার\\s*(?:সার্ভিস|কেয়ার|কেয়ার|সাপোর্ট)|কল\\s*সেন্টার",
  ].join("|")
);

function isCustomerService(title: string): boolean {
  return CUSTOMER_SERVICE.test(normalizeForRules(title));
}

// ─── Salary ──────────────────────────────────────────────────────────────────

const BDT = /\btk\b|\btk(?=[.\d])|\bbdt|bdt\b|৳|\btaka\b|টাকা/;
const BANGLADESH = /bangladesh|\bbd\b|dhaka|chattogram|chittagong|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|gazipur|বাংলাদেশ|ঢাকা/;
const SALARY_ANCHOR = /salar(?:y|ies)|compensation|remuneration|stipend|honorari?um|pay ?scale|বেতন|সম্মানী|মাসিক ভাতা/g;
// Money mentioned after these words is not the salary
const NOT_SALARY = /\bfees?\b|deposit|allowance|bonus|incentive|commission|\blunch\b|\bbill\b|ta\s*\/\s*da|\bprice\b|insurance|ভাতা|ফি |বোনাস|কমিশন/;
const AMOUNT =
  /(\d+(?:\.\d+)?)(?:\s*(k\b|thousand|lakhs?\b|lacs?\b|হাজার|লাখ|লক্ষ))?/g;
const FOREIGN_CURRENCY_BEFORE = /(?:[$€£₹]|\busd|\beur|\bgbp|\binr)\s*$/;
const NOT_MONTHLY =
  /^[^\d,;|]{0,12}?(?:(?:\/|per |a )\s*(?:hour|hr\b|day|class|session|lecture|week)|প্রতি\s*(?:ঘণ্টা|ঘন্টা|ক্লাস|দিন)|hourly|daily|weekly)/;
const YEARLY = /^\s*(?:\/-)?\s*(?:tk\.?|bdt|taka)?\s*(?:\/\s*(?:year|yr\b|annum)|per (?:year|annum)|annually|a year)/;
const OPEN_BEFORE = /(?:starting|starts? (?:from|at)|minimum|\bmin\b|at least|\bfrom)[^\d]{0,30}$/;
const OPEN_AFTER = /^\s*(?:\/-)?\s*(?:tk\.?|bdt|taka|টাকা)?\s*(?:\+|(?:and|or) (?:above|more)|onwards?|থেকে শুরু)/;
const RANGE_AFTER = /^\s*(?:\/-)?\s*(?:tk\.?|bdt|taka|টাকা|৳)?\s*(?:-|–|—|~|to\b|থেকে(?!\s*শুরু))\s*(?:tk\.?|bdt|৳)?\s*\d/;

const SALARY_WINDOW = 140;
/** The first figure must be this close to the word "salary" to belong to it. */
const MAX_ANCHOR_GAP = 60;

function multiplier(unit?: string): number {
  if (!unit) return 1;
  return /^(?:l|লা|লক্ষ)/.test(unit) ? 100000 : 1000;
}

/** Monthly BDT figures written next to salary wording. `open` means no upper limit is stated. */
function readSalaryText(rawText: string, assumeBdt: boolean): { amounts: number[]; open: boolean } {
  const text = normalizeForRules(rawText).replace(/(\d),(?=\d)/g, "$1");
  const amounts: number[] = [];

  for (const anchor of text.matchAll(SALARY_ANCHOR)) {
    const start = (anchor.index ?? 0) + anchor[0].length;
    let window = text.slice(start, start + SALARY_WINDOW);
    const cut = window.search(NOT_SALARY);
    if (cut >= 0) window = window.slice(0, cut);

    // Without a currency, only a Bangladeshi posting can be read as taka
    const hasBdt = BDT.test(window) || /[ঀ-৿]/.test(anchor[0]);
    if (!hasBdt && !assumeBdt) continue;

    let first = true;
    for (const m of window.matchAll(AMOUNT)) {
      const index = m.index ?? 0;
      if (first && index > MAX_ANCHOR_GAP) break;

      const value = parseFloat(m[1]) * multiplier(m[2]);
      const before = window.slice(0, index);
      const after = window.slice(index + m[0].length);
      const looksLikeYear = !m[2] && value >= 1990 && value <= 2100;
      if (value < 1000 || value > 2000000 || looksLikeYear || FOREIGN_CURRENCY_BEFORE.test(before)) continue;
      if (NOT_MONTHLY.test(after)) break;

      // "starting from Tk 15000" or "15000+" names no highest figure
      const openBefore = OPEN_BEFORE.test(`${anchor.input.slice(Math.max(0, start - 30), start)}${before}`);
      if (OPEN_AFTER.test(after) || (openBefore && first && !RANGE_AFTER.test(after))) {
        return { amounts, open: true };
      }
      amounts.push(YEARLY.test(after) ? value / 12 : value);
      first = false;
    }
  }

  // "15-20k": the unit written once applies to both ends of the range
  for (const m of text.matchAll(/(\d{1,3}(?:\.\d+)?)\s*(?:-|–|to)\s*(\d{1,3}(?:\.\d+)?)\s*k\b/g)) {
    if (amounts.length > 0) amounts.push(parseFloat(m[2]) * 1000);
  }
  return { amounts, open: false };
}

/**
 * The highest monthly salary in BDT the posting states, or null when it states none
 * (negotiable, foreign currency, hourly pay or only a minimum).
 */
export function highestMonthlySalaryBdt(job: ScreenableJob): number | null {
  const assumeBdt =
    BANGLADESH.test(`${job.location || ""} ${job.country || ""}`.toLowerCase()) || /bdjobs/i.test(job.sourceName || "");

  const fromText = readSalaryText(`${job.title}\n${job.description || ""}`, assumeBdt);
  const fromField = job.salaryText ? readSalaryText(`salary: ${job.salaryText}`, assumeBdt) : { amounts: [], open: false };
  if (fromText.open || fromField.open) return null;
  const amounts = [...fromText.amounts, ...fromField.amounts];

  if (/bdt|tk|taka|৳/i.test(job.salaryCurrency || "") && !/hour|day|week/i.test(job.salaryPeriod || "")) {
    // Several sources label monthly taka figures "yearly", so the figure is compared as it stands
    if (job.salaryMax && job.salaryMax >= 1000) amounts.push(job.salaryMax);
    else if (job.salaryMin && job.salaryMin >= MIN_MONTHLY_SALARY_BDT) amounts.push(job.salaryMin);
  }

  return amounts.length > 0 ? Math.max(...amounts) : null;
}

// ─── Combined check ──────────────────────────────────────────────────────────

/** The first "never show" rule the job breaks. */
export function findBlockedJob(job: ScreenableJob): RuleHit {
  if (isBlockedPlatform(job)) {
    return { blocked: true, reason: "SME Careers posting", evidence: `${job.title} | ${job.company}` };
  }
  if (isSalesOrMarketing(job.title)) {
    return { blocked: true, reason: "Sales or marketing role", evidence: job.title };
  }
  if (isCustomerService(job.title)) {
    return { blocked: true, reason: "Customer service or support role", evidence: job.title };
  }
  const femaleOnly = findFemaleOnlyBlock(job.title, job.description || "");
  if (femaleOnly.blocked) return femaleOnly;
  const experience = findExperienceBlock(`${job.title}\n${job.description || ""}`);
  if (experience.blocked) return experience;
  const salary = highestMonthlySalaryBdt(job);
  if (salary !== null && salary < MIN_MONTHLY_SALARY_BDT) {
    return {
      blocked: true,
      reason: `Highest stated salary is below Tk ${MIN_MONTHLY_SALARY_BDT} a month`,
      evidence: `Tk ${Math.round(salary)}`,
    };
  }
  return { blocked: false };
}

export function isBlockedJob(job: ScreenableJob): boolean {
  return findBlockedJob(job).blocked;
}
