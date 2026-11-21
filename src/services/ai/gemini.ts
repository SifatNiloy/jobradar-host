export interface GeminiGenerateOptions {
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  model?: string;
  timeoutMs?: number;
  responseMimeType?: string;
}

export interface JobAIAssessment {
  eligibilityStatus: "ELIGIBLE" | "STRETCH" | "GAP";
  eligibilityVerdict: string;
  aiExplanation: string;
  executiveSummary: string[];
  applicationTips: string[];
}

export interface JobSuitabilityResult {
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
  "gemini-3.5-flash"
];

let lastWorkingGeminiModel = "gemini-3.5-flash-lite";
let geminiHealthCache: { available: boolean; model: string | null; timestamp: number } | null = null;

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 10 ? key : null;
}

export function isGeminiAvailable(): boolean {
  return Boolean(getGeminiApiKey());
}

export function getLastWorkingGeminiModel(): string {
  return lastWorkingGeminiModel;
}

export async function checkGeminiStatus(): Promise<{ available: boolean; model: string | null }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return { available: false, model: null };
  }

  const now = Date.now();
  if (geminiHealthCache && now - geminiHealthCache.timestamp < 60000) {
    return { available: geminiHealthCache.available, model: geminiHealthCache.model };
  }

  const modelsToProbe = [
    lastWorkingGeminiModel,
    ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== lastWorkingGeminiModel)
  ];

  for (const model of modelsToProbe) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "ping" }] }],
          generationConfig: { maxOutputTokens: 2 }
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        lastWorkingGeminiModel = model;
        geminiHealthCache = { available: true, model, timestamp: now };
        return { available: true, model };
      }
      // If error (400, 404, 503), continue to next candidate model in list
    } catch {
      // try next
    }
  }

  geminiHealthCache = { available: false, model: null, timestamp: now };
  return { available: false, model: null };
}

export async function generateWithGeminiDetails(
  options: GeminiGenerateOptions
): Promise<{ text: string; model: string } | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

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

  for (const model of modelsToTry) {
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

      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 0) {
          lastWorkingGeminiModel = model;
          geminiHealthCache = { available: true, model, timestamp: Date.now() };
          return { text: text.trim(), model };
        }
      } else if (res.status === 400) {
        console.warn(`Gemini API key is invalid or malformed (HTTP 400). Please verify GEMINI_API_KEY.`);
        break; // Key invalid, other models won't succeed
      } else if (res.status === 429) {
        console.warn(`Gemini model ${model} rate limit reached (HTTP 429). Backing off.`);
      } else {
        console.warn(`Gemini model ${model} returned HTTP ${res.status}, trying next model in list...`);
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Gemini model ${model} fetch failed (${msg}), trying next...`);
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
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const modelsToTry = options?.model
    ? [options.model, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== options.model)]
    : [lastWorkingGeminiModel, ...CANDIDATE_GEMINI_MODELS.filter((m) => m !== lastWorkingGeminiModel)];

  const timeoutMs = options?.timeoutMs || 30000;
  const contents = [{ parts }];

  for (const model of modelsToTry) {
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
            temperature: options?.temperature ?? 0.1,
            maxOutputTokens: options?.maxTokens ?? 2048,
          }
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim().length > 0) {
          lastWorkingGeminiModel = model;
          geminiHealthCache = { available: true, model, timestamp: Date.now() };
          return text.trim();
        }
      } else if (res.status === 400) {
        console.warn(`Gemini API key is invalid or malformed (HTTP 400).`);
        break;
      }
    } catch {
      clearTimeout(timeoutId);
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
 * 1. Location / Geo check: Bangladesh local or genuine 100% worldwide remote.
 * 2. Seniority / Experience check: Max 4 years experience limit (rejects Senior, Lead, 5+ yrs exp).
 */
export async function verifyJobSuitabilityWithAI(job: {
  title: string;
  company: string;
  location?: string;
  description: string;
}): Promise<JobSuitabilityResult> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      isBDEligible: true,
      isSeniorityAppropriate: true,
      detectedYearsRequired: null,
      passed: true,
      confidence: "LOW",
      reason: "Gemini API key not configured; allowed by fallback"
    };
  }

  const prompt = `You are an expert technical recruiter assessing job postings for a Junior Software / AI / Data Engineer based in Dhaka, Bangladesh with ~2 years of experience.

The candidate has TWO STRICT MANDATORY CRITERIA:

1. BANGLADESH ELIGIBILITY (GEO CHECK):
   - Candidate lives in Dhaka, Bangladesh without foreign work visas.
   - Can ONLY work:
     a) Locally in Bangladesh (Dhaka / onsite / hybrid / local payroll)
     b) 100% Worldwide Remote (hires internationally anywhere in the world as contractor / B2B / Employer of Record like Deel/Remote.com)
   - STRICTLY REJECT any job that specifies or restricts hiring to a specific foreign country or region (e.g. US only, Europe only, UK only, Canada only, India only, UAE/United Arab Emirates only, Singapore only, Australia only, Latin America only) even if the title or text says 'Remote' or 'Contract'. A remote role restricted to UAE or India CANNOT be worked from Dhaka, Bangladesh!

2. SENIORITY & EXPERIENCE LIMIT (MAX 4 YEARS EXP):
   - The candidate is a JUNIOR with 2 years of experience.
   - If the job explicitly requires MORE THAN 4 YEARS of experience (e.g. 5+ years, 6+ years, 7+ years, 8+ years, 10+ years), or is strictly a Senior / Lead / Principal / Staff level role: IT MUST BE REJECTED.
   - Only junior, entry-level, associate, or mid-level roles requiring 0 to 4 years of experience are acceptable.

Analyze this job posting:
Job Title: ${job.title}
Company: ${job.company}
Location: ${job.location || "Remote"}
Job Description:
${(job.description || "").slice(0, 5000)}

Respond in valid JSON only matching this schema:
{
  "isBDEligible": boolean,
  "isSeniorityAppropriate": boolean,
  "detectedYearsRequired": number | null,
  "passed": boolean,
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "reason": "1-2 sentence concise explanation of why it passed or failed (mentioning geo and years of exp if relevant)"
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

    const isBDEligible = Boolean(parsed.isBDEligible);
    const isSeniorityAppropriate = Boolean(parsed.isSeniorityAppropriate);
    const passed = Boolean(parsed.passed ?? (isBDEligible && isSeniorityAppropriate));

    return {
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
