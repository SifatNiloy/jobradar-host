import { generateWithGemini, isGeminiAvailable } from "../ai/gemini";
import { ALERT_CANDIDATE, describeCandidateForPrompt } from "./candidate_profile";
import { AlertCategoryId, getCategoryMeta } from "./alert_categories";
import { detectRequiredExperienceYears } from "./eligibility_rules";

export interface AiScreenInput {
  key: string;
  title: string;
  company: string;
  location: string;
  category: AlertCategoryId;
  isBangladesh: boolean;
  description: string;
}

export interface AiScreenVerdict {
  isJobVacancy: boolean;
  geoEligible: boolean;
  experienceOk: boolean;
  educationOk: boolean;
  cgpaOk: boolean;
  genderOk: boolean;
  passed: boolean;
  /** 2–3 sentence personal note: why apply, how it fits, why it is good now / for the future (shown in Telegram). */
  note: string;
  reason: string;
}

// Requirements and location rules often sit at the end of a posting, so long ones keep both ends
const DESC_HEAD_CHARS = 3200;
const DESC_TAIL_CHARS = 1200;
const MAX_NOTE_CHARS = 480;
const MAX_NOTE_SENTENCES = 3;

function clipDescription(description: string): string {
  if (description.length <= DESC_HEAD_CHARS + DESC_TAIL_CHARS) return description;
  return `${description.slice(0, DESC_HEAD_CHARS)} [...] ${description.slice(-DESC_TAIL_CHARS)}`;
}

/** Keeps a note to at most three whole sentences, never cutting it mid-word. */
export function trimNote(note: string): string {
  const flat = note.replace(/\s+/g, " ").trim();
  // Shield the dots of common abbreviations so "B.Sc. CSE" is not read as a sentence end
  const shielded = flat.replace(/\b(?:[BM]\.\s?Sc|Ph\.\s?D|e\.g|i\.e|Sr|Jr|Ltd|Inc|St|Dr)\./gi, (m) => m.replace(/\./g, "\u0001"));
  const sentences = shielded.split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.replace(/\u0001/g, "."));

  let out = "";
  for (const sentence of sentences.slice(0, MAX_NOTE_SENTENCES)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > MAX_NOTE_CHARS) break;
    out = next;
  }
  if (out || !flat) return out;
  // A single over-long sentence: cut at the last word boundary
  return `${flat.slice(0, MAX_NOTE_CHARS).replace(/\s+\S*$/, "")}…`;
}

function buildPrompt(batch: AiScreenInput[]): string {
  const jobs = batch.map((j, i) => ({
    id: i + 1,
    title: j.title,
    company: j.company,
    location: j.location,
    category: getCategoryMeta(j.category).label,
    based_in_bangladesh: j.isBangladesh,
    description: clipDescription(j.description || ""),
  }));

  return `You screen job postings for ONE specific candidate and decide whether the candidate is ALLOWED TO APPLY.
Be inclusive: the candidate wants every job they are eligible for, including ones that need a little learning.
Only fail a job for a concrete, explicit blocker written in the posting.

CANDIDATE
${describeCandidateForPrompt()}

CHECKS (answer each per job). Do NOT judge how relevant or attractive the job is; only these six checks matter.
1. isJobVacancy: an employer is hiring for a real position (not an article, course, guide, listing page, or ad for a product).
2. geoEligible: someone living in Dhaka can get this job. TRUE for jobs located in Bangladesh. For jobs outside Bangladesh, TRUE only when at least one of these holds:
   (a) the location names no specific country or city ("Remote", "Worldwide", "Anywhere", "Global") and the posting sets no country restriction;
   (b) the posting says it hires from anywhere / worldwide / in Asia or Bangladesh, or takes international contractors from any country;
   (c) it explicitly requires Bengali / Bangla speakers, or explicitly offers visa sponsorship to international applicants.
   Otherwise FALSE. A job listed under a specific foreign country or city (e.g. "Campinas, Brazil", "Denver, CO", "Egypt") is restricted to that place unless (b) or (c) applies, even if it is remote. A description that never says where applicants may live does NOT satisfy (b). Also FALSE for US only, EU/UK right to work, India only, pay quoted only in another country's local currency, a team limited to one country ("join our US team"), or security clearance.
   Exception, category "Salaried PhD & Funded Master's in Europe": relocating is the point. TRUE when international / non-EU applicants may apply (the default for PhD positions and Erasmus Mundus / DAAD scholarships); FALSE only for "EU/EEA/home students only" or similar.
3. experienceOk: compare the MINIMUM required years with ${ALERT_CANDIDATE.maxRequiredExperienceYears}, never with the candidate's own years (stretch applications are wanted). FALSE only when the minimum is greater than ${ALERT_CANDIDATE.maxRequiredExperienceYears} or the role is explicitly senior/lead/principal/head level.
   Examples: "2 years" → TRUE, "3 years" → TRUE, "at least 3 years" → TRUE, "3-5 years" → TRUE (minimum 3), "4+ years" → TRUE, "5+ years" → FALSE, "6-8 years" → FALSE.
   Age limits are not experience. "Preferred" experience never fails.
4. educationOk: FALSE only if the posting REQUIRES a field the candidate clearly lacks and leaves no room for Physics or Computer Science (e.g. "BBA/MBA in Finance", "B.Pharm", "MBBS", "B.Sc. in Civil Engineering", "LLB", "CA/ACCA", "Diploma in Engineering only", "Hifz").
   TRUE for: any discipline; any Bachelor's/Master's; science / STEM / "Science or Mathematics" (Physics IS a science); Physics; CSE / CS / IT / ICT / Software / EEE / ETE / "Computer Science & Engineering", including "B.Sc. in CSE" or "Bachelor's in CSE/EEE" (the candidate's M.Sc. in Computer Science is accepted for these by most employers; say so in fit); "or related / equivalent field".
5. cgpaOk: FALSE only if a MANDATORY minimum CGPA of ${ALERT_CANDIDATE.education.bachelorCgpaBelow.toFixed(2)} or higher (4.00 scale), or First Class / First Division, is required for the Bachelor's degree specifically or for ALL academic levels / every exam.
   TRUE for: SSC/HSC GPA rules (5.00 scale); Master's-only CGPA rules; "no third class/division"; "at least one / two first divisions" (the candidate's SSC/HSC results can satisfy these); "preferred" CGPA; a CGPA below ${ALERT_CANDIDATE.education.bachelorCgpaBelow.toFixed(2)} (e.g. 2.50, 2.75).
6. genderOk: FALSE only if the posting accepts female applicants only. "Male/Female", "female candidates are encouraged / preferred" or no mention → TRUE.
passed = all six are TRUE.
reason = one short sentence naming the blocker, or "Eligible".

note (only when passed; empty string otherwise) = a personal note to the candidate, written as "you", 2-3 sentences, at most 60 words:
- Why this specific job is worth applying for, tied to the candidate's own skills, degrees, interests or situation (name the concrete overlap: e.g. their RAG/FastAPI work, Physics degree, Bengali fluency).
- Why it is good right now AND for the future: growth of the field or industry, pay potential (e.g. dollar income, MNC/bank pay scales, European PhD salaries), skills or credentials it builds, stability, international exposure.
- Motivating and energetic, but honest. Most of the note is about WHY it is worth it and what it builds, not about eligibility: do not re-explain that the candidate meets the requirements. Use at most one short clause for a real caveat (e.g. "it asks for B.Sc. CSE, but your M.Sc. CS is usually accepted", "it is outside Dhaka", "contract role").
- If the posting asks for 3-4 years of experience, call it a stretch worth trying; never claim the candidate already meets it.
- Never invent salary numbers, company facts or benefits that are not in the posting. Do not say THIS job pays well, pays in dollars or foreign currency, or can be done from Dhaka unless the posting says so; general, well-known pay and growth trends of the field are fine. Never mention CGPA. No emojis, no hashtags.
- Every note must be different; do not reuse sentence templates across jobs.

JOBS
${JSON.stringify(jobs, null, 1)}

Respond with a JSON array only, one object per job in the same order:
[{"id":1,"isJobVacancy":true,"geoEligible":true,"experienceOk":true,"educationOk":true,"cgpaOk":true,"genderOk":true,"passed":true,"reason":"Eligible","note":"..."}]`;
}

function parseVerdicts(raw: string, size: number): Array<AiScreenVerdict | null> {
  const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = clean.indexOf("[");
  const end = clean.lastIndexOf("]");
  if (start === -1 || end === -1) return new Array(size).fill(null);

  let parsed: unknown;
  try {
    parsed = JSON.parse(clean.slice(start, end + 1));
  } catch {
    return new Array(size).fill(null);
  }
  if (!Array.isArray(parsed)) return new Array(size).fill(null);

  const out: Array<AiScreenVerdict | null> = new Array(size).fill(null);
  parsed.forEach((item: Record<string, unknown>, i: number) => {
    const idx = typeof item?.id === "number" ? item.id - 1 : i;
    if (idx < 0 || idx >= size) return;
    const bool = (v: unknown, fallback = true) => (typeof v === "boolean" ? v : fallback);
    const isJobVacancy = bool(item.isJobVacancy);
    const geoEligible = bool(item.geoEligible, false);
    const experienceOk = bool(item.experienceOk);
    const educationOk = bool(item.educationOk);
    const cgpaOk = bool(item.cgpaOk);
    const genderOk = bool(item.genderOk);
    const passed = isJobVacancy && geoEligible && experienceOk && educationOk && cgpaOk && genderOk && bool(item.passed);
    out[idx] = {
      isJobVacancy,
      geoEligible,
      experienceOk,
      educationOk,
      cgpaOk,
      genderOk,
      passed,
      note: typeof item.note === "string" ? trimNote(item.note) : "",
      reason: typeof item.reason === "string" ? item.reason.trim().slice(0, 240) : passed ? "Eligible" : "Not eligible",
    };
  });
  return out;
}

/**
 * The model sometimes fails "4+ years" by comparing it with the candidate's own experience.
 * When the posting's stated minimum is within the limit, the number wins.
 */
export function applyExperienceLimit(verdict: AiScreenVerdict, description: string): AiScreenVerdict {
  if (verdict.experienceOk) return verdict;
  const required = detectRequiredExperienceYears(description);
  if (!required || required.years > ALERT_CANDIDATE.maxRequiredExperienceYears) return verdict;
  const passed = verdict.isJobVacancy && verdict.geoEligible && verdict.educationOk && verdict.cgpaOk && verdict.genderOk;
  return { ...verdict, experienceOk: true, passed, reason: passed ? "Eligible" : verdict.reason };
}

/**
 * Screens jobs in batches. Returns a verdict per key, or null when the AI could not
 * evaluate that job (unavailable, quota, parse error, or the deadline was reached).
 */
export async function screenJobsWithAI(
  inputs: AiScreenInput[],
  options: { batchSize?: number; deadlineAt?: number; delayMs?: number } = {}
): Promise<Map<string, AiScreenVerdict | null>> {
  const results = new Map<string, AiScreenVerdict | null>();
  if (inputs.length === 0) return results;
  if (!isGeminiAvailable()) {
    for (const j of inputs) results.set(j.key, null);
    return results;
  }

  const batchSize = Math.max(1, options.batchSize || 5);
  for (let i = 0; i < inputs.length; i += batchSize) {
    const batch = inputs.slice(i, i + batchSize);
    if (options.deadlineAt && Date.now() > options.deadlineAt) {
      for (const j of batch) results.set(j.key, null);
      continue;
    }

    let verdicts: Array<AiScreenVerdict | null> = new Array(batch.length).fill(null);
    try {
      const raw = await generateWithGemini({
        prompt: buildPrompt(batch),
        temperature: 0.1,
        maxTokens: 320 * batch.length + 300,
        timeoutMs: 40000,
        responseMimeType: "application/json",
      });
      if (raw) verdicts = parseVerdicts(raw, batch.length);
    } catch (err) {
      console.warn("[AI Screening] Batch failed:", err instanceof Error ? err.message : err);
    }

    batch.forEach((j, idx) => {
      const v = verdicts[idx];
      results.set(j.key, v ? applyExperienceLimit(v, j.description) : v);
    });
    if (options.delayMs) await new Promise((r) => setTimeout(r, options.delayMs));
  }
  return results;
}
