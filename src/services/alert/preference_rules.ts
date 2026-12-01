import { isBankEmployer } from "./alert_categories";
import { detectRequiredExperienceYears, normalizeForRules, RuleHit } from "./eligibility_rules";

/** Jobs the candidate has asked not to receive by Telegram (see also ../jobs/blocked_jobs.ts). */

export const CLOSED_POSTING =
  /no longer accepting applications|not (?:currently )?accepting applications|(?:this )?(?:position|vacancy) has (?:already )?been filled/i;

// ─── Industries: garments, textile, poultry, power (banks are exempt) ────────

const INDUSTRY_NAME =
  /\b(?:garments?|apparels?|attires?|clothing|knit(?:wear|ting|tex)?|sweaters?|denim|textiles?|tex(?=\s+(?:ltd|limited))|spinning|spinners|weaving|dyeing|rmg|buying (?:house|office)|fashions? (?:ltd|limited|wears?)|composite (?:mills?|ltd|limited|knit)|poultry|hatcher(?:y|ies)|feed mills?|feeds (?:ltd|limited|plc))\b|গার্মেন্ট|টেক্সটাইল|বস্ত্র|স্পিনিং|পোল্ট্রি|পোলট্রি|হ্যাচারি|ফিড মিল/;
// "Power BI", "PowerPoint" and "man power" are not the power industry
const POWER_COMPANY = /(?<!man )(?<!man-)\bpower\b(?!\s*(?:bi\b|point|apps|automate))|পাওয়ার|বিদ্যুৎ/;
const POWER_TITLE =
  /\bpower (?:plant|generation|sector|grid|station|transmission|distribution|engineer\w*)\b|পাওয়ার প্ল্যান্ট|বিদ্যুৎ কেন্দ্র/;
const INDUSTRY = "(?:garments?|textiles?|apparels?|rmg|knit(?:ting|wear)?|spinning|dyeing|poultry|power (?:plant|generation|sector))";
// Only wording that asks for a background in the industry, so a conglomerate listing its businesses is not caught
const INDUSTRY_REQUIRED = [
  new RegExp(`experience (?:in|of|with|from) (?:an? |the )?(?:reputed )?(?:\\w+ )?${INDUSTRY}\\b`),
  new RegExp(`\\b${INDUSTRY} (?:industry |sector )?(?:background|experience)\\b`),
  new RegExp(`following business areas?(?:\\(s\\))?\\s*:?[^.]{0,120}?\\b${INDUSTRY}\\b`),
];

// ─── Beauty parlours, and low-skill clerical or frontline work ────────────────

const BEAUTY_TITLE = /\b(?:beauty|beautician|parlou?r|salon|spa|make ?-?up artist|hair ?(?:stylist|dresser|cutter))\b|বিউটি|পার্লার/;
const BEAUTY_COMPANY = /\b(?:parlou?r|salon|beauty (?:lounge|care cent(?:er|re)))\b|পার্লার/;

const SKILLED_TITLE = /\b(?:engineer\w*|developer|programmer|analyst|scientist|architect|lecturer|teacher|researcher|software|network|cyber|machine learning|ai|ml)\b/;
const LOW_SKILL_TITLE =
  /\b(?:computer operator|data[- ]entry|typist|office (?:assistant|boy|attendant|support|executive)|admin(?:istrative)? assistant|receptionist|front[- ](?:desk|office)|call[- ]cent(?:er|re)|tele ?-?(?:caller|calling|sales|marketer|marketing)|customer (?:care|service) (?:executive|officer|representative|associate|agent|assistant)|show ?room|sales ?(?:man|girl|boy|person)|retail sales|cashier|store (?:keeper|assistant)|delivery (?:man|boy|rider|agent|executive|supervisor|person)|rider|driver|security (?:guard|supervisor)|waiter|cook|peon|packer|helper|medical information officer|mio|field (?:marketing )?(?:representative|executive|officer)|data collector|enumerator)\b|কম্পিউটার অপারেটর|ডাটা এন্ট্রি|অফিস সহকারী|অফিস সহায়ক|রিসিপশনিস্ট|সেলসম্যান|সেলস ম্যান|ডেলিভারি|সিকিউরিটি গার্ড|কল সেন্টার/;
const MS_OFFICE =
  /\b(?:ms|microsoft)[\s.-]*(?:office|word|excel)\b|\bword\s*(?:,|and|&)\s*excel\b|\bexcel\s*(?:,|and|&)\s*word\b|এমএস (?:অফিস|ওয়ার্ড|এক্সেল)/;
const HIGHER_SKILL =
  /\b(?:python|sql|programming|software|developer|machine learning|data (?:analysis|analytics|science)|power ?bi|tableau|networking|linux|cloud|api|seo|digital marketing|google ads|meta ads|artificial intelligence|llm|cyber ?security)\b/;
// Categories where an MS Office requirement marks routine clerical work
const OFFICE_SKILL_CATEGORIES = new Set(["open_background", "trade_commerce"]);

// ─── Design roles ────────────────────────────────────────────────────────────

const DESIGNER = /\bdesigners?\b|ডিজাইনার/;
const DESIGN_ROLE =
  /\bui\s*[/&+-]?\s*ux\b|\bux\s*[/&+-]?\s*ui\b|\b(?:ui|ux) (?:design\w*|researcher|writer)\b|\buser (?:experience|interface) design\w*|\b(?:product|graphics?|web|visual|motion|creative|brand|multimedia|packaging) design\w*|\bgraphics?\b|গ্রাফিক/;
const BUILDER_TITLE = /\b(?:developer|engineer\w*|programmer|lecturer|teacher|phd)\b/;

// Exam-preparation and question-solution pages that search results mistake for vacancies
const EXAM_ARTICLE = /নিয়োগ প্রস্তুতি|প্রশ্ন সমাধান|(?:exam|job) preparation|question solution/;

// ─── DevOps experience ───────────────────────────────────────────────────────

const MAX_DEVOPS_YEARS = 1;
const DEVOPS = "(?:dev ?-?ops|site reliability|\\bsre\\b)";
const DEVOPS_TITLE = new RegExp(DEVOPS);
const YEARS_THEN_DEVOPS = new RegExp(`(\\d{1,2})\\s*\\+?\\s*(?:(?:-|–|to)\\s*\\d{1,2}\\s*\\+?\\s*)?(?:years?|yrs?)([^.;]{0,60}?)${DEVOPS}`, "g");
const DEVOPS_THEN_YEARS = new RegExp(`${DEVOPS}[^.;]{0,30}?experience[^.;\\d]{0,20}?(\\d{1,2})\\s*\\+?\\s*(?:years?|yrs?)`);

function requiresDevopsYears(title: string, text: string): string | null {
  if (DEVOPS_TITLE.test(title)) {
    const required = detectRequiredExperienceYears(`${title}\n${text}`);
    if (required && required.years > MAX_DEVOPS_YEARS) return required.evidence;
  }
  for (const m of text.matchAll(YEARS_THEN_DEVOPS)) {
    // "3 years in backend or DevOps" accepts other experience
    if (Number(m[1]) > MAX_DEVOPS_YEARS && !/\bor\b/.test(m[2])) return m[0];
  }
  const reversed = text.match(DEVOPS_THEN_YEARS);
  return reversed && Number(reversed[1]) > MAX_DEVOPS_YEARS ? reversed[0] : null;
}

/** The first of the candidate's "do not send" rules that a job breaks. */
export function findUnwantedBlock(
  job: { title: string; company?: string | null; description?: string | null },
  category?: string
): RuleHit {
  const hit = (reason: string, evidence: string): RuleHit => ({ blocked: true, reason, evidence });
  const title = normalizeForRules(job.title);
  const company = normalizeForRules(job.company || "");
  const text = normalizeForRules(job.description || "");

  const closed = `${title} ${text}`.match(CLOSED_POSTING);
  if (closed) return hit("No longer accepting applications", closed[0]);

  if (EXAM_ARTICLE.test(title)) return hit("Not a job posting (exam preparation)", job.title);

  if (DESIGNER.test(title) || (DESIGN_ROLE.test(title) && !BUILDER_TITLE.test(title))) {
    return hit("Design role", job.title);
  }

  const devops = requiresDevopsYears(title, text);
  if (devops) return hit("Needs 2+ years of DevOps experience", devops);

  // Bank jobs are always wanted, whatever the industry or duties wording says
  if (category === "banking" || isBankEmployer(job.company || "", job.title)) return { blocked: false };

  if (INDUSTRY_NAME.test(`${title} | ${company}`) || POWER_COMPANY.test(company) || POWER_TITLE.test(title)) {
    return hit("Garments, textile, poultry or power industry", `${job.title} | ${job.company}`);
  }
  for (const pattern of INDUSTRY_REQUIRED) {
    const m = text.match(pattern);
    if (m) return hit("Garments, textile, poultry or power industry", m[0]);
  }

  if (BEAUTY_TITLE.test(title) || BEAUTY_COMPANY.test(company)) return hit("Beauty or parlour work", job.title);

  if (LOW_SKILL_TITLE.test(title) && !SKILLED_TITLE.test(title)) return hit("Low-skill role", job.title);
  if (category && OFFICE_SKILL_CATEGORIES.has(category) && MS_OFFICE.test(text) && !HIGHER_SKILL.test(`${title} ${text}`)) {
    return hit("Low-skill role", "asks mainly for MS Office skills");
  }
  return { blocked: false };
}
