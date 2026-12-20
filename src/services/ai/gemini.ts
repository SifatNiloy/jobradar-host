import { isActualJobPosting } from "../jobs/job_verifier";

export interface GeminiGenerateOptions {
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  model?: string;
  timeoutMs?: number;
  responseMimeType?: string;
  /**
   * How many 60-second waits to allow when every API key is rate limited. Defaults to 2 for the
   * batch alert pipeline; interactive web features pass 0 so they fail fast.
   */
  quotaWaitCycles?: number;
  /** Stop trying further keys / models after this time (epoch ms). */
  deadlineAt?: number;
}

export interface JobAIAssessment {
  eligibilityStatus: "ELIGIBLE" | "STRETCH" | "GAP";
  eligibilityVerdict: string;
  aiExplanation: string;
  executiveSummary: string[];
  applicationTips: string[];
}

export interface JobSuitabilityResult {
  isJobVacancy?: boolean;
  isBDEligible: boolean;
  isSeniorityAppropriate: boolean;
  detectedYearsRequired: number | null;
  passed: boolean;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  reason: string;
}

export type BDEligibilityResult = JobSuitabilityResult;

const CANDIDATE_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-2.5-flash-lite"
];

let lastWorkingGeminiModel = "gemini-3.5-flash-lite";
let currentKeyIndex = 0;
let geminiHealthCache: { available: boolean; model: string | null; timestamp: number } | null = null;

export function getAllGeminiApiKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_5,
    process.env.GEMINI_API_KEY,
  ];

  const unique: string[] = [];
  const seen = new Set<string>();

  for (const c of candidates) {
    if (c) {
      const trimmed = c.trim().replace(/^["']|["']$/g, "");
      if (trimmed.length > 10 && !seen.has(trimmed)) {
        seen.add(trimmed);
        unique.push(trimmed);
      }
    }
  }

  return unique;
}

export function getGeminiApiKey(): string | null {
  const keys = getAllGeminiApiKeys();
  if (keys.length === 0) return null;
  return keys[currentKeyIndex % keys.length];
}

export function isGeminiAvailable(): boolean {
  return getAllGeminiApiKeys().length > 0;
}

export function getLastWorkingGeminiModel(): string {
  return lastWorkingGeminiModel;
}

export async function checkGeminiStatus(): Promise<{ available: boolean; model: string | null }> {
  const keys = getAllGeminiApiKeys();
  if (keys.length === 0) {
    return { available: false, model: null };
  }

  // Health checks run from the web UI; cache them for 10 minutes and probe the free model
  // metadata endpoint, so they never consume generation quota shared with the alert pipeline.
  const now = Date.now();
  if (geminiHealthCache && now - geminiHealthCache.timestamp < 10 * 60 * 1000) {
    return { available: geminiHealthCache.available, model: geminiHealthCache.model };
  }

  const modelsToProbe = [
    lastWorkingGeminiModel,
    ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== lastWorkingGeminiModel)
  ];

  for (let k = 0; k < keys.length; k++) {
    const apiKey = keys[k];
    for (const model of modelsToProbe) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${apiKey}`;
        const res = await fetch(url, { method: "GET", signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          lastWorkingGeminiModel = model;
          currentKeyIndex = k;
          geminiHealthCache = { available: true, model, timestamp: now };
          return { available: true, model };
        }
      } catch {
        // try next
      }
    }
  }

  geminiHealthCache = { available: false, model: null, timestamp: now };
  return { available: false, model: null };
}

export async function generateWithGeminiDetails(
  options: GeminiGenerateOptions
): Promise<{ text: string; model: string } | null> {
  const keys = getAllGeminiApiKeys();
  if (keys.length === 0) return null;

  const modelsToTry = options.model
    ? [options.model, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== options.model)]
    : [lastWorkingGeminiModel, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== lastWorkingGeminiModel)];

  const timeoutMs = options.timeoutMs || 25000;

  // Add system instruction if supported or prepend to prompt
  let fullPrompt = options.prompt;
  if (options.systemPrompt) {
    fullPrompt = `[System Instructions: ${options.systemPrompt}]\n\n${options.prompt}`;
  }

  const contents = [
    {
      parts: [{ text: fullPrompt }]
    }
  ];

  // Up to 2 wait-cycles (60s hold each) if all keys encounter per-minute quota limits
  const MAX_QUOTA_RESET_CYCLES = Math.max(0, options.quotaWaitCycles ?? 2);

  for (let cycle = 0; cycle <= MAX_QUOTA_RESET_CYCLES; cycle++) {
    // Keys that are rate limited or rejected are skipped for the remaining models
    const rateLimited = new Set<string>(); // "keyIdx:model": quotas are per key AND per model
    const rejected = new Set<number>();

    // Each model is tried on every key before moving on: an overloaded model (503 / timeout) is
    // usually overloaded for all keys, while the same model on another key may still answer
    for (const model of modelsToTry) {
      for (let attempt = 0; attempt < keys.length; attempt++) {
        const keyIdx = (currentKeyIndex + attempt) % keys.length;
        if (rateLimited.has(`${keyIdx}:${model}`) || rejected.has(keyIdx)) continue;
        if (options.deadlineAt && Date.now() > options.deadlineAt) return null;

        const apiKey = keys[keyIdx];
        const label = `Key #${keyIdx + 1} model ${model}`;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents,
              generationConfig: {
                temperature: options.temperature ?? 0.2,
                maxOutputTokens: options.maxTokens ?? 1024,
                ...(options.responseMimeType ? { responseMimeType: options.responseMimeType } : {})
              }
            }),
            signal: controller.signal
          });

          if (res.ok) {
            const data = await res.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text && text.trim().length > 0) {
              lastWorkingGeminiModel = model;
              currentKeyIndex = keyIdx; // Pin this active working key
              geminiHealthCache = { available: true, model, timestamp: Date.now() };
              return { text: text.trim(), model };
            }
            console.warn(`[Gemini Pool] ${label} returned an empty answer, trying next...`);
          } else if (res.status === 429) {
            console.warn(`[Gemini Pool] ${label} rate limit reached (HTTP 429).`);
            rateLimited.add(`${keyIdx}:${model}`);
          } else if (res.status === 400 || res.status === 403) {
            console.warn(`[Gemini Pool] ${label} returned HTTP ${res.status}. Skipping this key.`);
            rejected.add(keyIdx);
          } else {
            console.warn(`[Gemini Pool] ${label} returned HTTP ${res.status}, trying next...`);
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`[Gemini Pool] ${label} fetch failed (${msg}), trying next...`);
        } finally {
          clearTimeout(timeoutId);
        }
      }
    }

    // Only hold for a quota reset when every key was rate limited. Timeouts, 4xx and
    // unknown-model errors will not recover by waiting, so fail fast instead of sleeping 2 minutes.
    if (rateLimited.size < keys.length * modelsToTry.length) break;

    if (cycle < MAX_QUOTA_RESET_CYCLES) {
      console.log(
        `[Gemini Pool] ⏳ All ${keys.length} API keys x ${modelsToTry.length} models hit rate limits or per-minute quotas. Holding state and waiting 60 seconds for quota reset (Cycle ${cycle + 1}/${MAX_QUOTA_RESET_CYCLES})...`
      );
      await new Promise((r) => setTimeout(r, 60000));
      currentKeyIndex = 0; // Reset to key 1 after quota window refreshes
    }
  }

  return null;
}

export async function generateWithGemini(options: GeminiGenerateOptions): Promise<string | null> {
  const result = await generateWithGeminiDetails(options);
  return result?.text || null;
}

export interface GeminiMultimodalPart {
  inlineData?: {
    mimeType: string;
    data: string; // base64
  };
  text?: string;
}

export async function generateWithGeminiMultimodal(
  parts: GeminiMultimodalPart[],
  options?: { model?: string; maxTokens?: number; temperature?: number; timeoutMs?: number }
): Promise<string | null> {
  const keys = getAllGeminiApiKeys();
  if (keys.length === 0) return null;

  const modelsToTry = options?.model
    ? [options.model, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== options.model)]
    : [lastWorkingGeminiModel, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== lastWorkingGeminiModel)];

  const timeoutMs = options?.timeoutMs || 30000;
  const contents = [{ parts }];
  const rejected = new Set<number>();

  // Try every model on every key: a 429 only blocks that one key+model pair
  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < keys.length; attempt++) {
      const keyIdx = (currentKeyIndex + attempt) % keys.length;
      if (rejected.has(keyIdx)) continue;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keys[keyIdx]}`;

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents,
            generationConfig: {
              temperature: options?.temperature ?? 0.1,
              maxOutputTokens: options?.maxTokens ?? 2048,
            }
          }),
          signal: controller.signal
        });

        if (res.ok) {
          const data = await res.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text && text.trim().length > 0) {
            lastWorkingGeminiModel = model;
            currentKeyIndex = keyIdx;
            geminiHealthCache = { available: true, model, timestamp: Date.now() };
            return text.trim();
          }
        } else if (res.status === 400 || res.status === 403) {
          rejected.add(keyIdx);
        }
      } catch {
        // timeout / network: try next
      } finally {
        clearTimeout(timeoutId);
      }
    }
  }

  return null;
}

export async function generateJobAIAssessment(
  job: {
    title: string;
    company: string;
    location: string;
    remoteType: string;
    description: string;
    requiredSkills?: string[];
    salaryMin?: number | null;
    salaryMax?: number | null;
    salaryCurrency?: string | null;
  },
  profile: {
    title?: string;
    yearsOfExperience?: number;
    currentLocation?: string;
    skills: Array<{ name: string; confidence: number }>;
  }
): Promise<JobAIAssessment | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const candidateSkills = profile.skills.map((s) => `${s.name} (${s.confidence}/10)`).join(", ");
  const jobDescriptionExcerpt = (job.description || "").slice(0, 3000);

  const prompt = `You are a high-level Career Strategist assessing job fit for an active job-seeker.
Analyze this job opening and candidate profile objectively:

CANDIDATE PROFILE:
- Target Title: ${profile.title || "Full Stack Developer"}
- Experience: ${profile.yearsOfExperience || 3} years
- Candidate Location: ${profile.currentLocation || "Bangladesh"}
- Skills & Confidence: ${candidateSkills}

JOB OPENING:
- Position: ${job.title}
- Company: ${job.company}
- Location & Work Arrangement: ${job.location} (${job.remoteType})
- Disclosed Tech Requirements: ${(job.requiredSkills || []).join(", ") || "General Engineering"}
- Job Description:
${jobDescriptionExcerpt}

YOUR TASK:
Return a valid JSON object strictly matching this schema with NO markdown code fences and NO prefix:
{
  "eligibilityStatus": "ELIGIBLE" | "STRETCH" | "GAP",
  "eligibilityVerdict": "Short 4-6 word verdict (e.g. 'Strong Direct Fit - Apply Now' or 'Stretch Role - Emphasize Adaptability' or 'Low Fit - Missing Core Stack')",
  "aiExplanation": "2-3 crisp sentences evaluating whether the candidate should apply, identifying what matches well and what skills they might need to highlight or brush up on.",
  "executiveSummary": [
    "1 sentence on core day-to-day responsibilities and mission of this role.",
    "1 sentence on primary technologies, tools, and technical environment.",
    "1 sentence highlighting key perks or considerations (remote flexibility, company mission, team structure)."
  ],
  "applicationTips": [
    "Specific tip 1 on how to tailor their resume/pitch for this exact job.",
    "Specific tip 2 on interview preparation or addressing possible skill gaps."
  ]
}`;

  try {
    const raw = await generateWithGemini({
      prompt,
      temperature: 0.1,
      maxTokens: 700,
      timeoutMs: 15000
    });

    if (!raw) return null;

    // Clean any markdown fences if model returned them
    const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanJson);

    return {
      eligibilityStatus: ["ELIGIBLE", "STRETCH", "GAP"].includes(parsed.eligibilityStatus)
        ? parsed.eligibilityStatus
        : "ELIGIBLE",
      eligibilityVerdict: parsed.eligibilityVerdict || "Applicable Position",
      aiExplanation: parsed.aiExplanation || "Profile aligns with primary job responsibilities.",
      executiveSummary: Array.isArray(parsed.executiveSummary) ? parsed.executiveSummary : [],
      applicationTips: Array.isArray(parsed.applicationTips) ? parsed.applicationTips : []
    };
  } catch {
    return null;
  }
}

/**
 * Evaluates whether a job posting is suitable for a Junior Software / AI / Data Engineer (2 yrs exp)
 * living in Dhaka, Bangladesh:
 * 0. Real Job Vacancy check: Deterministically and via AI rejects articles, guides, software downloads.
 * 1. Location / Geo check: Bangladesh local or genuine 100% worldwide remote.
 * 2. Seniority / Experience check: Max 3 years experience limit (rejects Senior, Lead, 4+ yrs exp).
 */
export async function verifyJobSuitabilityWithAI(job: {
  title: string;
  company: string;
  location?: string;
  description: string;
  sourceUrl?: string;
}): Promise<JobSuitabilityResult> {
  // 0. Deterministic pre-filter: reject educational guides, questions, downloads immediately
  const check = isActualJobPosting({
    title: job.title,
    company: job.company,
    sourceUrl: job.sourceUrl,
    description: job.description
  });
  if (!check.isValid) {
    return {
      isJobVacancy: false,
      isBDEligible: false,
      isSeniorityAppropriate: false,
      detectedYearsRequired: null,
      passed: false,
      confidence: "HIGH",
      reason: `Pre-check rejected non-job content: ${check.reason}`
    };
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      isJobVacancy: false,
      isBDEligible: false,
      isSeniorityAppropriate: false,
      detectedYearsRequired: null,
      passed: false,
      confidence: "LOW",
      reason: "Gemini API key not configured; rejected for safety (fail-closed)"
    };
  }

  const prompt = `You are an expert technical recruiter assessing job postings for a Junior Software / AI / Data Engineer based in Dhaka, Bangladesh with ~2 years of experience.

The candidate has THREE STRICT MANDATORY CRITERIA:

0. REAL JOB VACANCY CHECK (ABSOLUTE PREREQUISITE):
   - You MUST first verify: Is this text an ACTUAL, ACTIVE JOB VACANCY where an employer is seeking to hire an employee or contractor for a specific position?
   - STRICTLY REJECT:
     a) Educational articles, career guides, career profiles, career overviews, or tutorials:
        - Examples of NON-JOBS to reject:
          * "AI Engineer Guide: What They Do and How to Become One" (Udacity)
          * "What does a data engineer do? - CareerExplorer" (CareerExplorer)
          * "What is Backend Development - 5 Key Examples" (Netlify)
          * "How to Become an AI Engineer in 2026"
          * "Data Scientist vs Data Engineer: Differences Explained"
        - These are educational/informational articles explaining what a profession does or how to learn it, NOT an employer hiring for an open vacancy!
     b) Software, tool, or driver download pages, installation portals, product announcements, or release notes (e.g. 'Software Download', 'Download Windows 11', 'Release Notes', 'Changelog').
     c) Product marketing, sales landing pages, API documentation, or tech company showcase overviews.
     d) Aggregator directories, candidate profiles, resume books, or freelance agency listings.
   - If this is an article, guide, tutorial, product page, or software download, YOU MUST SET:
     "isJobVacancy": false,
     "isBDEligible": false,
     "isSeniorityAppropriate": false,
     "passed": false,
     "reason": "Rejected: Content is an informational article/guide/download page, not an actual job vacancy."

1. BANGLADESH ELIGIBILITY (GEO CHECK):
   - Candidate lives in Dhaka, Bangladesh without foreign work visas.
   - Can ONLY work:
     a) Locally in Bangladesh (Dhaka / onsite / hybrid / local payroll)
     b) 100% Worldwide Remote (hires internationally anywhere in the world as contractor / B2B / Employer of Record like Deel/Remote.com)
   - STRICTLY REJECT any job that specifies or restricts hiring to a specific foreign country or region (e.g. US only, Europe only, UK only, Canada only, India only, UAE/United Arab Emirates only, Singapore only, Australia only, Latin America only) even if the title or text says 'Remote' or 'Contract'. A remote role restricted to UAE or India CANNOT be worked from Dhaka, Bangladesh!

2. SENIORITY & EXPERIENCE LIMIT (MAX 3 YEARS EXP):
   - The candidate is a JUNIOR with 2 years of experience.
   - If the job explicitly requires 4 OR MORE YEARS of experience (e.g. 4 years, at least 4 years, 4+ years, 4-6 years, 5+ years, 8+ years), or is strictly a Senior / Lead / Principal / Staff level role: IT MUST BE REJECTED.
   - Only junior, entry-level, associate, or mid-level roles requiring 0 to 3 years of experience are acceptable.

Analyze this post:
Job Title: ${job.title}
Company: ${job.company}
Location: ${job.location || "Remote"}
Job Description:
${(job.description || "").slice(0, 5000)}

Respond in valid JSON only matching this schema:
{
  "isJobVacancy": boolean,
  "isBDEligible": boolean,
  "isSeniorityAppropriate": boolean,
  "detectedYearsRequired": number | null,
  "passed": boolean,
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "reason": "1-2 sentence concise explanation of why it passed or failed (mentioning whether it is a real job vacancy, geo eligibility, and seniority)"
}`;

  try {
    const raw = await generateWithGemini({
      prompt,
      temperature: 0.1,
      maxTokens: 500,
      timeoutMs: 15000,
      responseMimeType: "application/json"
    });

    if (!raw) {
      return {
        isJobVacancy: false,
        isBDEligible: false,
        isSeniorityAppropriate: false,
        detectedYearsRequired: null,
        passed: false,
        confidence: "LOW",
        reason: "AI check inconclusive (null response); rejected for safety"
      };
    }

    const clean = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(clean);

    const isJobVacancy = Boolean(parsed.isJobVacancy ?? true);
    const isBDEligible = Boolean(parsed.isBDEligible);
    const isSeniorityAppropriate = Boolean(parsed.isSeniorityAppropriate);
    const passed = Boolean(
      (parsed.passed ?? (isJobVacancy && isBDEligible && isSeniorityAppropriate)) &&
      isJobVacancy &&
      isBDEligible &&
      isSeniorityAppropriate
    );

    return {
      isJobVacancy,
      isBDEligible,
      isSeniorityAppropriate,
      detectedYearsRequired: typeof parsed.detectedYearsRequired === "number" ? parsed.detectedYearsRequired : null,
      passed,
      confidence: ["HIGH", "MEDIUM", "LOW"].includes(parsed.confidence) ? parsed.confidence : "MEDIUM",
      reason: parsed.reason || (passed ? "Approved for candidate" : "Not suitable for candidate")
    };
  } catch (err) {
    console.warn(`[Gemini Suitability Verifier] Error evaluating ${job.title} at ${job.company}:`, err);
    return {
      isBDEligible: false,
      isSeniorityAppropriate: false,
      detectedYearsRequired: null,
      passed: false,
      confidence: "LOW",
      reason: "AI evaluation error; rejected for safety"
    };
  }
}

/**
 * Backward compatibility alias for verifyJobSuitabilityWithAI
 */
export async function verifyJobBDEligibility(job: {
  title: string;
  company: string;
  location?: string;
  description: string;
}): Promise<BDEligibilityResult> {
  return verifyJobSuitabilityWithAI(job);
}
