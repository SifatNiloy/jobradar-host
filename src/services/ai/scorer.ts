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

export interface ScorerOptions {
  useAI?: boolean;
  resumeId?: string;
}

export async function computeJobMatch(
  job: Job,
  profile: UserProfile,
  options: ScorerOptions = { useAI: false }
): Promise<JobMatchResult> {
  const selectedResume = options.resumeId
    ? profile.resumes?.find((r) => r.id === options.resumeId)
    : profile.resumes?.find((r) => r.isActive) || profile.resume;

  const userSkillMap = new Map<string, number>();

  // If a specific resume is targeted and has extracted skills, prioritize them
  if (selectedResume?.extractedData?.skills && selectedResume.extractedData.skills.length > 0) {
    for (const skName of selectedResume.extractedData.skills) {
      userSkillMap.set(skName.toLowerCase().trim(), 9);
    }
  }

  // Complement with user's full skills matrix
  for (const sk of profile.skills) {
    const key = sk.name.toLowerCase().trim();
    if (!userSkillMap.has(key)) {
      userSkillMap.set(key, sk.confidence);
    }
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
        (clean.includes("python") && uSkill.includes("python")) ||
        (clean.includes("fastapi") && uSkill.includes("fastapi")) ||
        (clean.includes("express") && uSkill.includes("express")) ||
        (clean.includes("django") && uSkill.includes("django")) ||
        (clean.includes("flask") && uSkill.includes("flask")) ||
        (clean.includes("sql") && uSkill.includes("sql")) ||
        (clean.includes("git") && uSkill.includes("git")) ||
        (clean.includes("ci/cd") && (uSkill.includes("ci/cd") || uSkill.includes("cicd"))) ||
        (clean.includes("langchain") && uSkill.includes("langchain")) ||
        (clean.includes("llm") && (uSkill.includes("llm") || uSkill.includes("ai"))) ||
        ((clean.includes("fullstack") || clean.includes("full stack")) && (uSkill.includes("fullstack") || uSkill.includes("full stack") || uSkill.includes("react") || uSkill.includes("node")))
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
  let skillScore = 0;
  if (evaluatedCount > 0) {
    skillScore = Math.min(100, Math.round(totalSkillScore / evaluatedCount));
  } else {
    // If job didn't have explicit skills listed, check if candidate's skills are mentioned in title/desc
    const fullText = `${job.title} ${job.description}`.toLowerCase();
    let mentionedCount = 0;
    for (const [uSkill] of userSkillMap.entries()) {
      if (fullText.includes(uSkill)) {
        mentionedCount++;
      }
    }
    if (mentionedCount > 0) {
      skillScore = Math.min(70, 30 + mentionedCount * 10);
    } else {
      skillScore = 15; // Unspecified skills and candidate stack not mentioned
    }
  }

  // 2. Experience Match (20% weight)
  let experienceScore = 80;
  const userExp = selectedResume?.extractedData?.yearsOfExperience ?? profile.yearsOfExperience ?? 2;
  
  // Infer required minimum experience accurately
  let reqMinExp = job.experienceMin ?? null;
  if (reqMinExp === null) {
    const tLower = job.title.toLowerCase();
    if (tLower.includes("lead") || tLower.includes("principal") || tLower.includes("staff") || tLower.includes("architect")) {
      reqMinExp = 6;
    } else if (tLower.includes("senior") || tLower.includes("sr.") || tLower.includes("sr ") || job.seniorityLevel === "senior") {
      reqMinExp = 4;
    } else if (tLower.includes("junior") || tLower.includes("jr.") || tLower.includes("entry") || tLower.includes("associate") || tLower.includes("intern") || job.seniorityLevel === "junior") {
      reqMinExp = 0;
    } else {
      reqMinExp = 2;
    }
  }

  const expDiff = reqMinExp - userExp;
  let hasMajorExperienceGap = false;

  if (expDiff <= 0) {
    experienceScore = 100;
    matchReasons.push(`Your ${userExp} years of experience directly aligns with the required ${reqMinExp}+ years.`);
  } else if (expDiff === 1) {
    // 1-year gap is acceptable stretch margin
    experienceScore = 75;
    matchReasons.push(`Role requests ${reqMinExp}+ years vs your ${userExp} years of experience (manageable 1-year stretch).`);
  } else {
    // Gap > 1 year (e.g. 4+ years required vs 2 years user -> 2+ years gap)
    hasMajorExperienceGap = true;
    experienceScore = Math.max(10, 40 - expDiff * 15);
    matchReasons.push(`Role strictly requires ${reqMinExp}+ years vs your ${userExp} years of experience (${expDiff}-year gap).`);
  }

  // 3. Location / Remote Match (15% weight)
  let locationScore = 70;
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
    locationScore = 65;
  }

  // 4. Job Preference & Role Relevance Match (15% weight)
  let preferenceScore = 20;
  const titleLower = job.title.toLowerCase();
  const targetedTitles = [
    ...(selectedResume?.targetTitle ? [selectedResume.targetTitle] : []),
    ...(selectedResume?.label ? [selectedResume.label] : []),
    ...(profile.preferredTitles || []),
  ];
  const matchedTitle = targetedTitles.find((pt) => titleLower.includes(pt.toLowerCase()));
  
  const TECH_KEYWORDS = [
    "engineer", "developer", "architect", "programmer", "frontend", "front-end", "backend",
    "back-end", "fullstack", "full stack", "full-stack", "software", "web", "devops",
    "data engineer", "machine learning", "ai", "sde", "qa engineer", "tech lead", "coder"
  ];
  const isTechTitle = TECH_KEYWORDS.some((kw) => titleLower.includes(kw));

  const NON_TECH_KEYWORDS = [
    "learning & development", "human resources", "hr ", "recruiter", "talent acquisition",
    "accountant", "accounting", "sales executive", "marketing specialist", "office assistant",
    "administrative", "customer support", "customer service", "receptionist"
  ];
  const isExplicitNonTech = NON_TECH_KEYWORDS.some((nt) => titleLower.includes(nt));

  let isRoleMismatch = false;

  if (matchedTitle) {
    preferenceScore = 100;
    matchReasons.push(`Matches your targeted title: "${matchedTitle}".`);
  } else if (isTechTitle && !isExplicitNonTech) {
    preferenceScore = 50; // Tech role, but different specialization
  } else {
    preferenceScore = 0; // Not a targeted tech role
    isRoleMismatch = true;
    skillScore = Math.min(skillScore, 10); // Heavy penalty on skills if role is non-tech
  }

  // 5. Seniority Match (5% weight)
  let seniorityScore = 80;
  const userSeniority = selectedResume?.extractedData?.seniorityLevel ?? profile.seniorityLevel;
  if (job.seniorityLevel && userSeniority) {
    if (job.seniorityLevel === userSeniority) {
      seniorityScore = 100;
    } else if (
      (userSeniority === "junior" && job.seniorityLevel === "mid") ||
      (userSeniority === "mid" && job.seniorityLevel === "senior") ||
      (userSeniority === "senior" && job.seniorityLevel === "lead")
    ) {
      seniorityScore = 75;
    } else if (userSeniority === "junior" && (job.seniorityLevel === "senior" || reqMinExp >= 4)) {
      // Junior applying to Senior role: severe seniority mismatch
      seniorityScore = 15;
    } else {
      seniorityScore = 40;
    }
  }

  // 6. Other Factors (5% weight)
  const otherScore = job.salaryMin || job.companyLogo ? 90 : 70;

  // Composite calculation
  let overallScore = Math.round(
    skillScore * 0.4 +
    experienceScore * 0.2 +
    locationScore * 0.15 +
    preferenceScore * 0.15 +
    seniorityScore * 0.05 +
    otherScore * 0.05
  );

  // If there's an explicit role mismatch, cap score immediately
  if (isRoleMismatch) {
    overallScore = Math.min(overallScore, 28);
  }

  // If there's a major experience gap (> 1 year, e.g. Senior role for a 2-year junior):
  if (hasMajorExperienceGap) {
    overallScore = Math.min(overallScore, 42); // CANNOT EXCEED 42%!
  }

  // Default baseline assessment
  let eligibilityStatus: EligibilityStatus = "ELIGIBLE";
  let eligibilityVerdict = "High Match — Ready to Apply";

  if (isRoleMismatch) {
    eligibilityStatus = "GAP";
    eligibilityVerdict = "Low Fit — Role Mismatch";
  } else if (hasMajorExperienceGap) {
    eligibilityStatus = "GAP";
    eligibilityVerdict = `Experience Gap — Requires ${reqMinExp}+ Years`;
  } else if (expDiff === 1) {
    eligibilityStatus = "STRETCH";
    eligibilityVerdict = "Stretch Fit — 1 Year Experience Gap";
    if (overallScore >= 70) overallScore = 68;
  } else if (overallScore < 50 || skillScore < 30) {
    eligibilityStatus = "GAP";
    eligibilityVerdict = "High Skill Gap — Up-skilling Advised";
  } else if (overallScore < 70 || missingSkills.length > 2) {
    eligibilityStatus = "STRETCH";
    eligibilityVerdict = "Stretch Fit — Emphasize Adaptability";
  }

  let aiExplanation = `Strong fit for ${job.title} at ${job.company}. You have ${strongMatches.length} core primary skill matches (${strongMatches.slice(0, 3).join(", ") || "core tech"}) with high confidence.`;
  if (hasMajorExperienceGap) {
    aiExplanation = `Experience Gap: This position explicitly targets a Senior engineer with ${reqMinExp}+ years of experience. With ${userExp} years, this exceeds the normal 1-year stretch margin.`;
  } else if (missingSkills.length > 0) {
    aiExplanation += ` Highlight your ability to quickly adapt to ${missingSkills.slice(0, 2).join(" & ")}.`;
  }

  let executiveSummary: string[] = [
    `${job.title} opportunity at ${job.company} focused on modern software delivery.`,
    `Requires proficiency in ${(job.requiredSkills || []).slice(0, 4).join(", ") || "core technologies"}.`,
    `Location: ${job.location} with ${job.remoteType} flexibility.`
  ];
  let applicationTips: string[] = [
    `Highlight your hands-on experience with ${strongMatches.slice(0, 2).join(" and ") || "key technologies"} in your summary.`,
    hasMajorExperienceGap
      ? `Acknowledge your ${userExp} years vs ${reqMinExp}+ years required by demonstrating high-velocity project outcomes and production ownership.`
      : missingSkills.length > 0
      ? `Address ${missingSkills[0]} by showing projects where you learned similar frameworks quickly.`
      : "Link directly to your GitHub portfolio and live demos."
  ];

  // 1. Primary AI Intelligence: Optional on-demand Google Gemini Flash assessment
  let aiAssessed = false;
  if (options.useAI && isGeminiAvailable()) {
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

        // Reconcile overallScore with AI assessment verdict:
        const verdictLower = eligibilityVerdict.toLowerCase();
        if (hasMajorExperienceGap) {
          // Rule-based experience gap takes absolute precedence: a junior cannot be "Ready to Apply" for a Senior 4+ yr role
          eligibilityStatus = "GAP";
          eligibilityVerdict = `Experience Gap — Requires ${reqMinExp}+ Years`;
          overallScore = Math.min(overallScore, 42);
        } else if (eligibilityStatus === "GAP" || verdictLower.includes("mismatch") || verdictLower.includes("low fit") || verdictLower.includes("experience gap")) {
          overallScore = Math.min(overallScore, isRoleMismatch ? 25 : 38);
        } else if (eligibilityStatus === "STRETCH") {
          overallScore = Math.min(Math.max(overallScore, 50), 68);
        } else if (eligibilityStatus === "ELIGIBLE" && !isRoleMismatch) {
          overallScore = Math.max(overallScore, 72);
        }
      }
    } catch (geminiErr) {
      console.warn("Gemini assessment notice (using fallback):", geminiErr);
    }
  }

  // 2. Offline Fallback: Local Ollama llama3.1 / qwen2.5 if Gemini not used/failed
  if (options.useAI && !aiAssessed) {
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
