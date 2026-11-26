import { ALERT_CANDIDATE } from "./candidate_profile";

/**
 * Deterministic eligibility rules for the personalized alert. They run before (and
 * independently of) the AI check so that obvious blockers never reach Telegram even when
 * the AI is unavailable. Each check returns the evidence text so rejections can be logged.
 */

export interface RuleHit {
  blocked: boolean;
  reason?: string;
  evidence?: string;
}

const BANGLA_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

export function normalizeForRules(text: string): string {
  return (text || "")
    .replace(/[০-৯]/g, (d) => BANGLA_DIGITS[d] || d)
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function windowAround(text: string, index: number, length: number, before = 90, after = 90): string {
  return text.slice(Math.max(0, index - before), Math.min(text.length, index + length + after));
}

// ─── 1. CGPA cut-offs ────────────────────────────────────────────────────────

const PREFERENCE_WORDS = /prefer|preferable|desirable|advantage|plus point|will get priority|added advantage|is a plus/;
const SCHOOL_LEVEL_WORDS = /\bssc\b|\bhsc\b|o[\s-]?level|a[\s-]?level|secondary|dakhil|alim|এসএসসি|এইচএসসি/;
const MASTERS_ONLY_WORDS = /master|\bmsc\b|m\.sc|\bmba\b|post[\s-]?grad|\bma\b|\bmss\b|\bmcom\b/;
const BACHELOR_OR_ALL_WORDS = /bachelor|graduation|graduate|honours|hons|\bbsc\b|b\.sc|undergrad|\bbba\b|all (?:level|exam|academic|public)|each|every|throughout|academic (?:career|records?|life)|degree|university|স্নাতক|সকল/;

const CGPA_VALUE_AFTER =
  /(c\.?\s?g\.?\s?p\.?\s?a\.?|\bgpa\b|grade point average|\bcgpa\b)[^0-9.]{0,40}?([0-4]\.\d{1,2})(?:\s*(?:\/|out\s*(?:of)?|on a scale of|in a scale of|on a|in)\s*([45])(?:\.0{1,2})?)?/g;
const CGPA_VALUE_BEFORE =
  /([0-4]\.\d{1,2})\s*(?:\/\s*([45])(?:\.0{1,2})?|out\s*(?:of)?\s*([45])(?:\.0{1,2})?)?\s*(?:or above|or higher|and above|\+)?\s*(?:in\s+)?(?:c\.?\s?g\.?\s?p\.?\s?a|\bgpa\b)/g;

/**
 * Detects a mandatory minimum CGPA the candidate cannot meet
 * (Bachelor's CGPA below ALERT_CANDIDATE.education.bachelorCgpaBelow on a 4.00 scale).
 */
export function findCgpaBlock(rawText: string): RuleHit {
  const text = normalizeForRules(rawText);
  if (!/gpa|grade point|first class|1st class|first division/.test(text)) return { blocked: false };

  const limit = ALERT_CANDIDATE.education.bachelorCgpaBelow;
  const candidates: Array<{ value: number; scale: number | null; index: number; length: number }> = [];

  for (const m of text.matchAll(CGPA_VALUE_AFTER)) {
    candidates.push({ value: parseFloat(m[2]), scale: m[3] ? parseInt(m[3], 10) : null, index: m.index ?? 0, length: m[0].length });
  }
  for (const m of text.matchAll(CGPA_VALUE_BEFORE)) {
    const scale = m[2] || m[3];
    candidates.push({ value: parseFloat(m[1]), scale: scale ? parseInt(scale, 10) : null, index: m.index ?? 0, length: m[0].length });
  }

  for (const c of candidates) {
    if (isNaN(c.value) || c.value > 4 || c.value < limit) continue;
    if (c.scale === 5) continue; // SSC/HSC GPA scale

    const ctx = windowAround(text, c.index, c.length);
    // Level words are read from the text just before the number ("Bachelor's with CGPA 3.00")
    // plus a little after ("CGPA 3.25 out of 4.00 for each")
    const levelCtx = windowAround(text, c.index, c.length, 100, 40);
    const preferenceCtx = windowAround(text, c.index, c.length, 30, 60);

    if (PREFERENCE_WORDS.test(preferenceCtx)) continue;
    if (SCHOOL_LEVEL_WORDS.test(levelCtx) && !BACHELOR_OR_ALL_WORDS.test(levelCtx)) continue;
    if (MASTERS_ONLY_WORDS.test(levelCtx) && !/bachelor|graduation|honours|hons|\bbsc\b|b\.sc|undergrad|\ball\b|each|every|both/.test(levelCtx)) continue;

    return {
      blocked: true,
      reason: `Requires minimum CGPA ${c.value.toFixed(2)} (candidate's Bachelor's CGPA is below ${limit.toFixed(2)})`,
      evidence: ctx.trim(),
    };
  }

  // "First class in all / in Bachelor's" (≈ CGPA 3.00+ on a 4.00 scale)
  const firstClass = /(?:first|1st)\s*(?:class|division)(?:\s*\/\s*(?:division|class))?(?:\s*or\s*equivalent)?\s*(?:cgpa\s*)?(?:in|at)\s*(?:all|each|every|bachelor|graduation|honours|hons|b\.?sc|undergrad)/;
  const fcMatch = text.match(firstClass);
  if (fcMatch) {
    const ctx = windowAround(text, fcMatch.index ?? 0, fcMatch[0].length);
    if (!PREFERENCE_WORDS.test(ctx) && !/at least one|any one|one first|minimum one/.test(ctx)) {
      return { blocked: true, reason: "Requires First Class in Bachelor's / all exams", evidence: ctx.trim() };
    }
  }

  return { blocked: false };
}

// ─── 2. Degree restrictions ──────────────────────────────────────────────────

// Fields that do NOT cover a B.Sc. Physics + M.Sc. Computer Science holder
const OTHER_DEGREE_FIELDS =
  /\bbba\b|\bmba\b|business (?:administration|studies)|accounting|accountancy|\bfinance\b|banking (?:and|&) insurance|marketing|economics|commerce|\bb\.?\s?com\b|\bm\.?\s?com\b|human resource|\bhrm\b|supply chain|\bllb\b|\blaw\b|pharmacy|b\.?\s?pharm|mbbs|\bbds\b|nursing|civil engineering|mechanical engineering|textile|architecture|agricultur|english (?:literature|language)|\bbangla\b|islamic|arabic|journalism|mass communication|sociology|social (?:work|welfare|science)|public health|nutrition|fashion|apparel|fisheries|veterinary|\bdvm\b|chemistry|biology|microbiology|biochemistry|statistics|mathematics|\bmath\b|education|\bb\.?\s?ed\b|\bm\.?\s?ed\b/;

// Signals that the candidate's degrees (Physics / CS) or any degree are acceptable
const ACCEPTED_DEGREE_SIGNALS =
  /\bany\b|physics|science|computer|\bcse\b|\bcs\b|information technology|software|\bict\b|\bstem\b|relevant|related|equivalent|similar|engineering (?:or|\/)|\beee\b|\bete\b|data science|artificial intelligence|যেকোনো|যে কোন|বিজ্ঞান|পদার্থ|কম্পিউটার/;

// "Social science", "business science"... must not count as an accepted science degree
const NON_STEM_SCIENCE = /(?:social|political|library|health|food|environmental|veterinary|animal|earth|business|fashion|nutrition|home|islamic|sports|military) science/g;

const EDUCATION_HEADER =
  /(?:educational requirements?|education(?:al)? qualifications?|academic qualifications?|education\s*:|qualifications?\s*:|শিক্ষাগত যোগ্যতা)\s*:?\s*/;
const EDUCATION_SECTION_END =
  /experience requirements?|additional requirements?|job responsibilities|responsibilities|job context|compensation|salary|workplace|employment status|job location|application deadline/;

/** Pulls the education requirement clause (≤ 400 chars) out of a description. */
export function extractEducationSection(rawText: string): string {
  const text = normalizeForRules(rawText);
  const header = text.match(EDUCATION_HEADER);
  if (!header || header.index === undefined) return "";
  let section = text.slice(header.index + header[0].length, header.index + header[0].length + 400);
  const end = section.search(EDUCATION_SECTION_END);
  if (end >= 0) section = section.slice(0, end);
  return section.trim().length >= 10 ? section.trim() : "";
}

/**
 * Detects an education clause that only accepts degrees the candidate does not hold
 * (e.g. "BBA/MBA in Finance", "B.Pharm", "B.Sc. in Civil Engineering").
 */
export function findDegreeMismatch(rawText: string): RuleHit {
  const edu = extractEducationSection(rawText);
  if (!edu) return { blocked: false };
  if (!OTHER_DEGREE_FIELDS.test(edu)) return { blocked: false };
  if (ACCEPTED_DEGREE_SIGNALS.test(edu.replace(NON_STEM_SCIENCE, " "))) return { blocked: false };
  return {
    blocked: true,
    reason: "Education requirement limited to degrees other than Physics / Computer Science",
    evidence: edu.slice(0, 200),
  };
}

// ─── 3. Required experience ──────────────────────────────────────────────────

const EXPERIENCE_WORDS = /experience|experienced|\bexp\b|অভিজ্ঞতা/;
const AGE_WORDS = /\bage\b|aged|years old|year old|বয়স|বছর বয়স|not more than \d+ years|maximum \d+ years of age|below \d+ years/;
const COMPANY_BOAST = /(?:with|over|for|since|of|has|have|our|we|company'?s?|legacy|history|established|track record)\s*(?:over|more than|nearly|almost|about)?\s*$/;

/**
 * Returns the minimum years of experience the posting mandates (null when none is stated).
 * Ignores age limits ("Age: 22-30 years"), company history ("with over 20 years of experience")
 * and "preferred" experience.
 */
export function detectRequiredExperienceYears(rawText: string): { years: number; evidence: string } | null {
  const text = normalizeForRules(rawText);
  let best: { years: number; evidence: string } | null = null;

  const pattern = /(?:(?:at\s*least|minimum(?:\s*of)?|min\.?|more than|over)\s*)?(\d{1,2})(?:\.\d)?\s*\+?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*\+?\s*)?(?:years?|yrs?|বছর)/g;
  for (const m of text.matchAll(pattern)) {
    const idx = m.index ?? 0;
    const years = parseInt(m[1], 10);
    if (isNaN(years) || years > 20) continue;

    const before = text.slice(Math.max(0, idx - 40), idx);
    const after = text.slice(idx + m[0].length, idx + m[0].length + 70);
    const near = `${before} ${m[0]} ${after}`;
    // Age is checked only right next to the number so "Age: 22-30 years; Experience: 2 years"
    // still reads the 2 years correctly
    const tight = text.slice(Math.max(0, idx - 25), idx + m[0].length + 15);

    if (!EXPERIENCE_WORDS.test(near)) continue;
    if (AGE_WORDS.test(tight)) continue;
    // "What we are looking for: 4+ years" is a requirement heading, not a company boast
    if (COMPANY_BOAST.test(before) && !/require|must|need|should|minimum|at least|looking for|seeking|you(?:'ll| will)? (?:have|bring)|candidates?|applicants?/.test(before)) continue;
    if (/prefer|preferable|desirable|advantage|nice to have|is a plus|bonus/.test(after.slice(0, 50))) continue;
    // "experience: 2 years" or "2 years of experience" — experience word must be adjacent
    const adjacent = EXPERIENCE_WORDS.test(after.slice(0, 45)) || EXPERIENCE_WORDS.test(before.slice(-25));
    if (!adjacent) continue;

    if (!best || years > best.years) {
      best = { years, evidence: near.trim() };
    }
  }
  return best;
}

export function findExperienceBlock(rawText: string): RuleHit {
  const req = detectRequiredExperienceYears(rawText);
  const max = ALERT_CANDIDATE.maxRequiredExperienceYears;
  if (req && req.years > max) {
    return { blocked: true, reason: `Requires ${req.years}+ years of experience (limit ${max})`, evidence: req.evidence };
  }
  return { blocked: false };
}

// ─── 4. Seniority from title ─────────────────────────────────────────────────

const SENIOR_TITLE =
  /\b(?:senior|sr\.?|lead|principal|staff (?:engineer|software|data|ml|machine|scientist|researcher|developer|product)|architect|director|head|vice president|vp|avp|svp|evp|manager|chief|cto|ceo|cfo|coo|cio|ciso|gm|agm|dgm|general manager|professor|headmaster|head teacher|superintendent|expert level)\b/i;

// Grade titles common in Bangladesh that are open to ~2 years of experience
const JUNIOR_GRADE_EXCEPTIONS =
  /\b(?:senior|sr\.?)\s+(?:officer|executive|associate)\b|\bassistant manager\b|\bjunior manager\b|\btrainee manager\b|\brelationship (?:manager|officer)\b|\bassociate (?:product|project) manager\b|\b(?:assistant|junior) project manager\b|lead generation|\bteam member\b/i;

// ─── Female-only postings ────────────────────────────────────────────────────

const BOTH_GENDERS = /\bmales?\b|পুরুষ/;
const FEMALE_AS_TOPIC = /\b(?:female|women'?s?)[\s-]+(?:empowerment|entrepreneur\w*|rights|development|education program\w*)/g;
const FEMALE_TITLE = /\bfemales?\b|\blady\b|\bonly (?:for )?(?:women|ladies)\b|\bwomen only\b|[([]\s*(?:women|মহিলা|নারী)\s*[)\]]|(?:শুধু(?:মাত্র)?|কেবল)\s*(?:মহিলা|নারী)/;
// Explicit restrictions only: "female candidates are encouraged / preferred" must not match
const FEMALE_ONLY_TEXT = [
  /\bonly\s+(?:the\s+)?(?:female|women|woman)s?(?:\s+(?:candidates?|applicants?))?\s+(?:can|may|should|need|are|is|will|to)\b[^.;]{0,40}?\b(?:appl\w*|eligible|allowed)/,
  /\b(?:female|women)(?:\s+(?:candidates?|applicants?))?\s+only\b/,
  /\bonly\s+(?:female|women)\s+(?:candidates?|applicants?)\b/,
  /\bgender\s*[:\-]\s*(?:only\s+)?females?\b(?!\s*(?:\/|&|,|and|or)\s*male)/,
  /(?:শুধু(?:মাত্র)?|কেবল)\s*(?:মহিলা|নারী)\s*(?:প্রার্থী|আবেদন)/,
];

/** True for postings that accept female applicants only. */
export function findFemaleOnlyBlock(title: string, description = ""): RuleHit {
  const hit = (evidence: string): RuleHit => ({ blocked: true, reason: "Female applicants only", evidence });

  const t = normalizeForRules(title).replace(FEMALE_AS_TOPIC, " ");
  if (!BOTH_GENDERS.test(t)) {
    // শিক্ষিকা is a female teacher; "শিক্ষক / শিক্ষিকা" is open to both
    if (FEMALE_TITLE.test(t) || (t.includes("শিক্ষিকা") && !t.includes("শিক্ষক"))) return hit(title);
  }

  const text = normalizeForRules(description);
  for (const pattern of FEMALE_ONLY_TEXT) {
    const m = text.match(pattern);
    if (!m) continue;
    const before = text.slice(Math.max(0, (m.index ?? 0) - 20), m.index ?? 0);
    if (/\bmale\s*(?:\/|&|,|and|or)\s*$/.test(before)) continue; // "male and female only"
    return hit(m[0]);
  }
  return { blocked: false };
}

export function findSeniorTitle(title: string): RuleHit {
  const t = title || "";
  const stripped = t.replace(JUNIOR_GRADE_EXCEPTIONS, " ");
  const m = stripped.match(SENIOR_TITLE);
  if (m) {
    // "Assistant Professor" / "Associate Professor" also need PhD-level experience
    return { blocked: true, reason: `Senior title ("${m[0]}")`, evidence: t };
  }
  return { blocked: false };
}
