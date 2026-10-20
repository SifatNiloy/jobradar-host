import { Job, JobMatchResult, EligibilityStatus } from "@/types/job";
import { UserProfile } from "@/types/profile";
import { generateWithOllama, isOllamaAvailable } from "./ollama";
import { isGeminiAvailable, generateJobAIAssessment } from "./gemini";

let ollamaAvailabilityCache: { available: boolean; timestamp: number } | null = null;

async function checkOllamaCached(): Promise<boolean> {
  const now = Date.now();
  if (ollamaAvailabilityCache && now - ollamaAvailabilityCache.timestamp < 30000) {
    return ollamaAvailabilityCache.available;
  }
  const available = await isOllamaAvailable();
  ollamaAvailabilityCache = { available, timestamp: now };
  return available;
}

export async function computeJobMatch(job: Job, profile: UserProfile): Promise<JobMatchResult> {
  const userSkillMap = new Map<string, number>();
  for (const sk of profile.skills) {
    userSkillMap.set(sk.name.toLowerCase().trim(), sk.confidence);
  }

  // Helper to find matching skill with aliases
  const findUserSkillConfidence = (reqSkill: string): { matched: boolean; confidence: number; name: string } => {
    const clean = reqSkill.toLowerCase().trim();
    if (userSkillMap.has(clean)) {
      return { matched: true, confidence: userSkillMap.get(clean) || 5, name: reqSkill };
    }

    // Check partial alias matches
    for (const [uSkill, conf] of userSkillMap.entries()) {
      if (
        (clean.includes("react") && uSkill.includes("react")) ||
        (clean.includes("next") && uSkill.includes("next")) ||
        (clean.includes("node") && uSkill.includes("node")) ||
        (clean.includes("typescript") && uSkill.includes("typescript")) ||
        (clean.includes("javascript") && uSkill.includes("javascript")) ||
        (clean.includes("postgres") && uSkill.includes("postgres")) ||
        (clean.includes("mongo") && uSkill.includes("mongo")) ||
        (clean.includes("tailwind") && uSkill.includes("tailwind")) ||
        (clean.includes("aws") && uSkill.includes("aws")) ||
        (clean.includes("docker") && uSkill.includes("docker")) ||
        (clean.includes("graphql") && uSkill.includes("graphql")) ||
        (clean.includes("python") && uSkill.includes("python"))
      ) {
        return { matched: true, confidence: conf, name: reqSkill };
      }
    }
    return { matched: false, confidence: 0, name: reqSkill };
  };

  const strongMatches: string[] = [];
  const partialMatches: string[] = [];
  const missingSkills: string[] = [];
  const matchReasons: string[] = [];

  const allReq = [...(job.requiredSkills || []), ...(job.preferredSkills || [])];
  const uniqueReq = Array.from(new Set(allReq.map((s) => s.trim()))).filter(Boolean);

  let totalSkillScore = 0;
  let evaluatedCount = 0;

  for (const req of uniqueReq) {
    const match = findUserSkillConfidence(req);
    evaluatedCount++;
    if (match.matched) {
      if (match.confidence >= 7) {
        strongMatches.push(req);
        totalSkillScore += (match.confidence / 10) * 100;
      } else {
        partialMatches.push(req);
        totalSkillScore += (match.confidence / 10) * 80;
      }
    } else {
      missingSkills.push(req);
      totalSkillScore += 0;
    }
  }

  // 1. Skill Match (40% weight)
  const skillScore = evaluatedCount > 0 ? Math.min(100, Math.round(totalSkillScore / evaluatedCount)) : 80;

  // 2. Experience Match (20% weight)
  let experienceScore = 90;
  const userExp = profile.yearsOfExperience || 3;
  const reqMinExp = job.experienceMin || 2;
  const reqMaxExp = job.experienceMax || 5;

  if (userExp >= reqMinExp && userExp <= reqMaxExp + 2) {
    experienceScore = 100;
    matchReasons.push(`Your ${userExp} years of experience directly aligns with the required ${reqMinExp}+ years.`);
  } else if (userExp < reqMinExp) {
    const diff = reqMinExp - userExp;
    experienceScore = Math.max(40, 100 - diff * 20);
    matchReasons.push(`Role requests ${reqMinExp}+ years vs your ${userExp} years of experience.`);
  } else {
    experienceScore = 90;
    matchReasons.push(`You exceed the minimum experience baseline.`);
  }

  // 3. Location / Remote Match (15% weight)
  let locationScore = 80;
  const isUserRemote = profile.remotePreference === "remote" || profile.remotePreference === "any";
  const isJobRemote = job.remoteType === "remote";

  if (isUserRemote && isJobRemote) {
    locationScore = 100;
    matchReasons.push("100% remote match with your work arrangement preference.");
  } else if (job.remoteType === "hybrid" && profile.remotePreference !== "onsite") {
    locationScore = 75;
  } else if (job.country && profile.preferredCountries.some((c) => c.toLowerCase().includes(job.country?.toLowerCase() || ""))) {
    locationScore = 95;
  } else {
    locationScore = 70;
  }

  // 4. Job Preference Match (10% weight)
  let preferenceScore = 85;
  const titleLower = job.title.toLowerCase();
  const matchedTitle = profile.preferredTitles.find((pt) => titleLower.includes(pt.toLowerCase()));
  if (matchedTitle) {
    preferenceScore = 100;
    matchReasons.push(`Matches your targeted title: "${matchedTitle}".`);
  }

  // 5. Seniority Match (10% weight)
  let seniorityScore = 85;
  if (job.seniorityLevel && profile.seniorityLevel) {
    if (job.seniorityLevel === profile.seniorityLevel) {
      seniorityScore = 100;
    } else if (
      (profile.seniorityLevel === "mid" && job.seniorityLevel === "senior") ||
      (profile.seniorityLevel === "senior" && job.seniorityLevel === "lead")
    ) {
      seniorityScore = 80;
    } else {
      seniorityScore = 65;
    }
  }

  // 6. Other Factors (5% weight)
  const otherScore = job.salaryMin || job.companyLogo ? 95 : 80;

  // Composite calculation according to Section 23 weights
  const overallScore = Math.round(
    skillScore * 0.4 +
    experienceScore * 0.2 +
    locationScore * 0.15 +
    preferenceScore * 0.1 +
    seniorityScore * 0.1 +
    otherScore * 0.05
  );

  // Default baseline assessment
  let eligibilityStatus: EligibilityStatus = "ELIGIBLE";
  let eligibilityVerdict = "High Match — Ready to Apply";
  if (overallScore < 60) {
    eligibilityStatus = "GAP";
    eligibilityVerdict = "High Skill Gap — Up-skilling Advised";
  } else if (overallScore < 75 || missingSkills.length > 2) {
    eligibilityStatus = "STRETCH";
    eligibilityVerdict = "Stretch Fit — Emphasize Adaptability";
  }

  let aiExplanation = `Strong fit for ${job.title} at ${job.company}. You have ${strongMatches.length} core primary skill matches (${strongMatches.slice(0, 3).join(", ") || "core tech"}) with high confidence.`;
  if (missingSkills.length > 0) {
    aiExplanation += ` Highlight your ability to quickly adapt to ${missingSkills.slice(0, 2).join(" & ")}.`;
  }

  let executiveSummary: string[] = [
    `${job.title} opportunity at ${job.company} focused on modern software delivery.`,
    `Requires proficiency in ${(job.requiredSkills || []).slice(0, 4).join(", ") || "core technologies"}.`,
    `Location: ${job.location} with ${job.remoteType} flexibility.`
  ];
  let applicationTips: string[] = [
    `Highlight your hands-on experience with ${strongMatches.slice(0, 2).join(" and ") || "key technologies"} in your summary.`,
    missingSkills.length > 0
      ? `Address ${missingSkills[0]} by showing projects where you learned similar frameworks quickly.`
      : "Link directly to your GitHub portfolio and live demos."
  ];

  // 1. Primary AI Intelligence: Google AI Studio Gemini Flash (Zero cost, 1,000,000 token context)
  let aiAssessed = false;
  if (isGeminiAvailable()) {
    try {
      const geminiAssessment = await generateJobAIAssessment(job, profile);
      if (geminiAssessment) {
        aiAssessed = true;
        eligibilityStatus = geminiAssessment.eligibilityStatus;
        eligibilityVerdict = geminiAssessment.eligibilityVerdict;
        aiExplanation = geminiAssessment.aiExplanation;
        if (geminiAssessment.executiveSummary && geminiAssessment.executiveSummary.length > 0) {
          executiveSummary = geminiAssessment.executiveSummary;
        }
        if (geminiAssessment.applicationTips && geminiAssessment.applicationTips.length > 0) {
          applicationTips = geminiAssessment.applicationTips;
        }
      }
    } catch (geminiErr) {
      console.warn("Gemini assessment notice (using fallback):", geminiErr);
    }
  }

  // 2. Offline Fallback: Local Ollama llama3.1 / qwen2.5 if Gemini not used/failed
  if (!aiAssessed) {
    const ollamaOnline = await checkOllamaCached();
    if (ollamaOnline) {
      try {
        const prompt = `You are an AI Job Matching assistant. Read this candidate profile and real job description:
Candidate Profile:
- Skills: ${profile.skills.map((s) => `${s.name} (${s.confidence}/10)`).join(", ")}
- Experience: ${profile.yearsOfExperience} years, Level: ${profile.seniorityLevel}
- Remote Preference: ${profile.remotePreference}

Job Opening:
- Title: ${job.title} at ${job.company}
- Location: ${job.location} (${job.remoteType})
- Description: ${job.description.slice(0, 1000)}

Calculated Match Score: ${overallScore}%
Strong Matches: ${strongMatches.join(", ") || "None"}
Skill Gaps: ${missingSkills.join(", ") || "None"}

Write a concise 2-sentence match summary explaining why this job fits (or doesn't fit) the user based on the actual description and a key tip for their application. Be specific about the company and role. Do not output markdown fences or quotes.`;

        const ollamaRes = await generateWithOllama({
          prompt,
          timeoutMs: 8000
        });

        if (ollamaRes && ollamaRes.trim().length > 20) {
          aiExplanation = ollamaRes.trim();
        }
      } catch {}
    }
  }

  return {
    overallScore,
    skillScore,
    experienceScore,
    locationScore,
    preferenceScore,
    seniorityScore,
    strongMatches,
    partialMatches,
    missingSkills,
    matchReasons,
    aiExplanation,
    eligibilityStatus,
    eligibilityVerdict,
    executiveSummary,
    applicationTips,
    computedAt: new Date().toISOString()
  };
}
