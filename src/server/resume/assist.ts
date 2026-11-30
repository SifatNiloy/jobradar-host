import { AssistAction, CareerProfile, ResumeDocument } from "@/types/resume";
import { resumeToPlainText } from "@/lib/resume/text";
import { aiJson, aiText, TRUTHFULNESS_RULES } from "./ai";

export interface AssistInput {
  action: AssistAction;
  text?: string;
  /** For "bullets": the entry being written. */
  entry?: { title?: string; organization?: string; summary?: string; bullets?: string[] };
  document?: ResumeDocument | null;
  career?: CareerProfile | null;
  instructions?: string;
}

const WEAK = /^(responsible for|worked on|helped( to)?|assisted (with|in)|duties included|involved in|tasked with)\s+/i;

function ruleBased(action: AssistAction, text: string): string[] {
  const t = text.trim().replace(WEAK, "");
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  if (action === "shorten") return [cap.split(/\s+/).slice(0, 20).join(" ").replace(/[,;:]$/, "")];
  return [cap.replace(/\.$/, "")];
}

function context(input: AssistInput): string {
  const doc = input.document;
  const target = doc?.target;
  return [
    target && `Target role: ${target.jobTitle}${target.company ? ` at ${target.company}` : ""}`,
    doc?.analysis?.keywords?.length && `Target keywords: ${doc.analysis.keywords.join(", ")}`,
    target?.jobDescription && `Job description (excerpt): ${target.jobDescription.slice(0, 3000)}`,
    input.career?.facts?.length && `Known facts: ${input.career.facts.map((f) => f.answer).join(" | ").slice(0, 2000)}`,
    input.instructions && `Extra instructions from the candidate: ${input.instructions}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const ACTION_PROMPTS: Record<Exclude<AssistAction, "summary" | "bullets" | "cover_letter">, string> = {
  improve: "Rewrite this resume bullet to be stronger: lead with an action verb, show scope and result, use the target's terminology where truthful.",
  quantify:
    "Rewrite this bullet so it shows measurable impact. If the text has no numbers, insert a clearly marked placeholder such as [number] or [%] that the candidate must fill in themselves. Never make up a value.",
  shorten: "Shorten this bullet to at most 20 words while keeping the key achievement.",
  expand: "Expand this bullet with more concrete detail about how and with what tools, staying under 30 words and using only facts present.",
  keywords: "Rewrite this bullet to naturally include relevant target keywords, but only keywords that the bullet's facts genuinely support.",
};

/** Returns 1-3 suggestions (or one long text for summary / cover letter). */
export async function runAssist(input: AssistInput): Promise<{ suggestions: string[]; usedAI: boolean }> {
  const ctx = context(input);

  if (input.action === "cover_letter") {
    const doc = input.document;
    if (!doc) return { suggestions: [], usedAI: false };
    const result = await aiText(
      `Write a concise, specific cover letter (250-350 words, 3-4 paragraphs) for this candidate and target.
${TRUTHFULNESS_RULES}
${ctx}

CANDIDATE RESUME:
${resumeToPlainText(doc).slice(0, 8000)}

Address it to the hiring team${doc.target.company ? ` at ${doc.target.company}` : ""}. Open with why this role, then 2 concrete pieces of evidence from the resume
that match the job's needs, then a short closing. Plain text only, no placeholders, no markdown. Sign with the candidate's name.`,
      { maxTokens: 1500, temperature: 0.6 }
    );
    return { suggestions: result ? [result.text] : [], usedAI: Boolean(result) };
  }

  if (input.action === "summary") {
    const doc = input.document;
    const result = await aiJson<{ suggestions: string[] }>(
      `Write 3 alternative professional summaries (2-4 sentences, under 75 words each) for the resume below, aimed at the target.
${TRUTHFULNESS_RULES}
${ctx}

RESUME:
${doc ? resumeToPlainText(doc).slice(0, 8000) : input.text || ""}

Return ONLY JSON: { "suggestions": ["", "", ""] }`,
      { maxTokens: 1500, temperature: 0.6 }
    );
    return { suggestions: result?.data?.suggestions?.filter(Boolean).slice(0, 3) || [], usedAI: Boolean(result) };
  }

  if (input.action === "bullets") {
    const e = input.entry || {};
    const careerMatch = input.career?.experience.find((x) => x.title === e.title || x.organization === e.organization);
    const result = await aiJson<{ suggestions: string[] }>(
      `Write 4 strong resume bullets for this entry, aimed at the target role.
${TRUTHFULNESS_RULES}
${ctx}

ENTRY: ${e.title || ""}${e.organization ? ` at ${e.organization}` : ""}
${e.summary ? `Description: ${e.summary}` : ""}
Existing bullets: ${(e.bullets || []).join(" | ") || "(none)"}
${careerMatch ? `Facts about this role from the career profile: ${careerMatch.bullets.join(" | ")}` : ""}

Return ONLY JSON: { "suggestions": ["", "", "", ""] }`,
      { maxTokens: 1500, temperature: 0.5 }
    );
    return { suggestions: result?.data?.suggestions?.filter(Boolean).slice(0, 6) || [], usedAI: Boolean(result) };
  }

  const text = (input.text || "").trim();
  if (!text) return { suggestions: [], usedAI: false };
  const result = await aiJson<{ suggestions: string[] }>(
    `${ACTION_PROMPTS[input.action]}
${TRUTHFULNESS_RULES}
${ctx}

BULLET: ${text}

Return ONLY JSON with 3 alternatives: { "suggestions": ["", "", ""] }`,
    { maxTokens: 1000, temperature: 0.6 }
  );
  if (!result?.data?.suggestions?.length) return { suggestions: ruleBased(input.action, text), usedAI: false };
  return { suggestions: result.data.suggestions.filter((s) => typeof s === "string" && s.trim()).slice(0, 3), usedAI: true };
}
