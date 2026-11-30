import { generateWithGeminiDetails, isGeminiAvailable } from "@/services/ai/gemini";

/**
 * JSON-mode Gemini call for the resume builder. Fails fast on rate limits (interactive UI),
 * strips code fences and extracts the outermost JSON value. Returns null when AI is unavailable
 * or the output cannot be parsed, so callers can fall back to rule-based logic.
 */
export async function aiJson<T>(
  prompt: string,
  options: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}
): Promise<{ data: T; model: string } | null> {
  if (!isGeminiAvailable()) return null;
  const result = await generateWithGeminiDetails({
    prompt,
    temperature: options.temperature ?? 0.3,
    maxTokens: options.maxTokens ?? 4096,
    timeoutMs: options.timeoutMs ?? 60_000,
    responseMimeType: "application/json",
    quotaWaitCycles: 0,
  });
  if (!result) return null;
  const parsed = parseJsonLoose<T>(result.text);
  return parsed === null ? null : { data: parsed, model: result.model };
}

export async function aiText(
  prompt: string,
  options: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}
): Promise<{ text: string; model: string } | null> {
  if (!isGeminiAvailable()) return null;
  const result = await generateWithGeminiDetails({
    prompt,
    temperature: options.temperature ?? 0.5,
    maxTokens: options.maxTokens ?? 2048,
    timeoutMs: options.timeoutMs ?? 45_000,
    quotaWaitCycles: 0,
  });
  return result ? { text: result.text.trim(), model: result.model } : null;
}

export function parseJsonLoose<T>(raw: string): T | null {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
}

/** Shared rules injected into every resume-writing prompt. */
export const TRUTHFULNESS_RULES = `STRICT TRUTHFULNESS RULES:
- Use ONLY facts present in the candidate data below (career profile, uploaded resumes, notes, answers).
- Never invent employers, job titles, dates, degrees, certifications, tools, metrics, team sizes or results.
- You may rephrase, reorder, merge, shorten and choose what to emphasize, and you may describe transferable skills that the facts support.
- If a number would strengthen a bullet but none is given, write the bullet without a number. Do not use placeholders like [X].
- Skills and tools: list only ones that appear in the candidate data or that the candidate explicitly confirmed. Never add a skill just because the job asks for it.
- If an answer names alternatives ("X or Y"), do not claim all of them; use the general term the answer supports.
- Do not attach newly confirmed experience to a specific employer or project unless the answer says where it happened.
- Write in the candidate's voice without personal pronouns ("Built…", not "I built…").`;
