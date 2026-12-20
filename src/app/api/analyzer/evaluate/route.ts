import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, getMemoriesForAIContext } from "@/lib/storage";
import { isGeminiAvailable, generateWithGemini } from "@/services/ai/gemini";
import { sandboxed } from "@/server/sandbox";

export interface JobFitAnalysisResult {
  jobTitle: string;
  company: string;
  location: string;
  overallFitScore: number;
  eligibilityStatus: "PERFECT_FIT" | "STRONG_FIT" | "STRETCH_FIT" | "MAJOR_GAP" | "ROLE_MISMATCH";
  verdict: string;
  fitSummary: string;
  matchedSkills: Array<{
    name: string;
    confidence: number;
    matchType: "exact" | "partial" | "resume_mentioned";
  }>;
  missingSkills: Array<{
    name: string;
    importance: "critical" | "important" | "bonus";
    reason: string;
  }>;
  whatToLearn: Array<{
    skill: string;
    priority: "High" | "Medium" | "Low";
    description: string;
    estimatedTimeToLearn: string;
    suggestedTopics: string[];
  }>;
  experienceAnalysis: {
    candidateExperience: string;
    requiredExperience: string;
    gapDescription: string;
    isManageableStretch: boolean;
    recommendation: string;
  };
  educationAnalysis: {
    candidateEducation: string;
    requiredEducation: string;
    verdict: string;
  };
  languagesAnalysis: {
    matchedLanguages: string[];
    note: string;
  };
  keyStrengths: string[];
  tailoredApplicationPitch: string;
  interviewPrepQuestions: Array<{
    question: string;
    category: "Technical" | "Architecture" | "Behavioral";
    whyTheyAsk: string;
    howToAnswer: string;
  }>;
  analyzedAt: string;
  modelUsed: string;
}

async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { jobTitle: inputTitle, company: inputCompany, location: inputLocation, jobDescription, jobUrl } = body;

    if (!jobDescription || jobDescription.trim().length < 30) {
      return NextResponse.json({ error: "Please provide a more detailed job description (minimum 30 characters)." }, { status: 400 });
    }

    const profile = await getStoredProfile();
    let memoryContext = "";
    try {
      memoryContext = await getMemoriesForAIContext();
    } catch {
      memoryContext = "";
    }

    const candidateName = profile.name || "Candidate";
    const candidateTitle = profile.title || "Full Stack Software Engineer";
    const candidateExp = profile.yearsOfExperience ?? 2;
    const candidateSeniority = profile.seniorityLevel || "junior";
    const candidateLocation = profile.currentLocation || "Dhaka, Bangladesh";
    const candidateSkillsStr = profile.skills.map((s) => `${s.name} (${s.confidence}/10)`).join(", ");
    const candidateEduStr = (profile.education || [])
      .map((e) => `${e.degree} at ${e.institution} (${e.startYear || ""}-${e.endYear || "Present"})`)
      .join("; ") || "B.Sc. in Computer Science";
    const candidateQualsStr = (profile.qualifications || [])
      .map((q) => `${q.title} (${q.issuer})`)
      .join("; ") || "Standard tech certifications";
    const candidateLangsStr = (profile.languagesList || [])
      .map((l) => `${l.language} (${l.proficiency})`)
      .join(", ") || (profile.languages || ["English"]).join(", ");
    const resumeExcerpt = profile.resume?.extractedText
      ? profile.resume.extractedText.slice(0, 4000)
      : "No uploaded resume file yet.";

    // Fallback detection of title/company if not passed
    let jobTitle = inputTitle || "Software Engineer";
    const company = inputCompany || "Hiring Company";
    const location = inputLocation || "Worldwide / Remote";

    if (!inputTitle || inputTitle === "Analyzed Position") {
      const firstLine = jobDescription.split("\n")[0].slice(0, 80);
      if (firstLine.toLowerCase().includes("developer") || firstLine.toLowerCase().includes("engineer")) {
        jobTitle = firstLine;
      }
    }

    // 1. Attempt AI analysis via Google Gemini Flash
    if (isGeminiAvailable()) {
      const prompt = `You are an elite Technical Career Advisor, Senior Engineering Hiring Manager, and Personal Career Coach.
Analyze this job description against the candidate's real profile and resume with uncompromising honesty and deep practical insight.

CANDIDATE INFORMATION:
- Name: ${candidateName}
- Current Title: ${candidateTitle}
- Genuine Experience: ${candidateExp} years (${candidateSeniority} level)
- Location: ${candidateLocation} (Remote preference: ${profile.remotePreference})
- Education: ${candidateEduStr}
- Certifications/Qualifications: ${candidateQualsStr}
- Languages: ${candidateLangsStr}
- Confirmed Skills Matrix: ${candidateSkillsStr}
- Resume Highlights & Text:
${resumeExcerpt}

${memoryContext}
TARGET JOB DETAILS:
- Title: ${jobTitle}
- Company: ${company}
- Location: ${location}
- Source URL: ${jobUrl || "Direct Job Description"}
- Full Job Description:
${jobDescription.slice(0, 10000)}

EVALUATION DIRECTIVES:
1. 1-YEAR STRETCH RULE ON EXPERIENCE:
   - The candidate has ${candidateExp} years of experience (${candidateSeniority}).
   - If the job asks for 3 years, it's a 1-year stretch (Manageable stretch, good to apply).
   - If the job explicitly requires Senior / Lead with 4-8+ years, there is a > 1-year experience gap. State this clearly: their tech stack may align, but recruiters may screen on seniority. Score should reflect this realistic barrier (cap fit score around 35-50% for senior roles).
2. SKILL GAP PRECISION:
   - Identify which technologies mentioned in the job description are missing from the candidate's skills and resume.
   - For missing skills, construct an actionable "What to Learn" roadmap prioritized by importance.
3. PERSONALIZED APPLICATION PITCH:
   - Write a compelling 2-paragraph cover/pitch letter specifically connecting the candidate's genuine background to this company's mission and technical stack.
4. PREDICTED INTERVIEW QUESTIONS:
   - Provide 3-4 realistic questions specific to this company and tech stack.

OUTPUT FORMAT:
Return ONLY a valid JSON object matching this schema exactly, with NO markdown code blocks (\`\`\`json) and NO conversational text:
{
  "jobTitle": "${jobTitle}",
  "company": "${company}",
  "location": "${location}",
  "overallFitScore": 78,
  "eligibilityStatus": "STRONG_FIT",
  "verdict": "Strong Technical Alignment — 1-Year Experience Stretch",
  "fitSummary": "A concise 2-3 sentence executive breakdown of how well the candidate fits this opening.",
  "matchedSkills": [
    { "name": "React.js", "confidence": 9, "matchType": "exact" }
  ],
  "missingSkills": [
    { "name": "Docker", "importance": "critical", "reason": "Required for microservice deployments mentioned in job description" }
  ],
  "whatToLearn": [
    {
      "skill": "Docker Containerization",
      "priority": "High",
      "description": "Learn multi-stage Docker builds and Docker Compose for full-stack environments.",
      "estimatedTimeToLearn": "1-2 weekends",
      "suggestedTopics": ["Dockerfile directives", "Container networking", "Docker Compose"]
    }
  ],
  "experienceAnalysis": {
    "candidateExperience": "${candidateExp} years (${candidateSeniority})",
    "requiredExperience": "e.g. 3+ years required",
    "gapDescription": "Explanation of the experience difference.",
    "isManageableStretch": true,
    "recommendation": "Advice on framing their hands-on projects to compensate for any gap."
  },
  "educationAnalysis": {
    "candidateEducation": "${candidateEduStr}",
    "requiredEducation": "e.g. Degree in CS or equivalent experience",
    "verdict": "Candidate degree satisfies typical employer requirements."
  },
  "languagesAnalysis": {
    "matchedLanguages": ["English"],
    "note": "Meets communication requirements."
  },
  "keyStrengths": [
    "Proven full-stack proficiency with Next.js and TypeScript",
    "Strong database grounding with MongoDB and PostgreSQL",
    "Rapid learner demonstrated across multiple modern web frameworks"
  ],
  "tailoredApplicationPitch": "A personalized 2-paragraph pitch the candidate can use when applying or messaging the recruiter.",
  "interviewPrepQuestions": [
    {
      "question": "Realistic technical or behavioral question for this job",
      "category": "Technical",
      "whyTheyAsk": "Why the hiring manager asks this",
      "howToAnswer": "Tactical advice on how the candidate should answer using their own background"
    }
  ]
}`;

      try {
        const rawResponse = await generateWithGemini({
          prompt,
          temperature: 0.15,
          maxTokens: 2500,
          timeoutMs: 30000
        });

        if (rawResponse) {
          const cleanJson = rawResponse.replace(/```json/gi, "").replace(/```/g, "").trim();
          const parsed = JSON.parse(cleanJson);
          return NextResponse.json({
            ...parsed,
            analyzedAt: new Date().toISOString(),
            modelUsed: "Gemini 3.5 Flash (Cloud AI)"
          });
        }
      } catch (geminiErr: any) {
        console.warn("Gemini Analyzer evaluation fallback:", geminiErr?.message);
      }
    }

    // 2. Offline / Ollama Fallback or Heuristic Analyzer
    const userSkills = profile.skills || [];
    const jobTextLower = jobDescription.toLowerCase();

    const matchedSkills: JobFitAnalysisResult["matchedSkills"] = [];
    const missingSkills: JobFitAnalysisResult["missingSkills"] = [];

    // Common tech keywords to look for in job
    const KNOWN_TECH = [
      "react", "next.js", "node.js", "typescript", "javascript", "python", "mongodb",
      "postgresql", "docker", "kubernetes", "aws", "graphql", "tailwind", "redis",
      "git", "rest", "ci/cd", "vue", "angular", "java", "golang", "c#", "azure", "gcp"
    ];

    let matchedCount = 0;
    let totalIdentified = 0;

    for (const tech of KNOWN_TECH) {
      if (jobTextLower.includes(tech)) {
        totalIdentified++;
        const candidateSkill = userSkills.find((s) => s.name.toLowerCase().includes(tech));
        if (candidateSkill) {
          matchedCount++;
          matchedSkills.push({
            name: candidateSkill.name,
            confidence: candidateSkill.confidence,
            matchType: "exact"
          });
        } else {
          missingSkills.push({
            name: tech.charAt(0).toUpperCase() + tech.slice(1),
            importance: tech === "docker" || tech === "aws" || tech === "kubernetes" ? "critical" : "important",
            reason: `Explicitly highlighted in the role's technology requirements.`
          });
        }
      }
    }

    // Determine experience requirement from text
    let reqExp = 3;
    if (jobTextLower.includes("senior") || jobTextLower.includes("lead") || jobTextLower.includes("5+ year") || jobTextLower.includes("5 years")) {
      reqExp = 5;
    } else if (jobTextLower.includes("junior") || jobTextLower.includes("entry") || jobTextLower.includes("1 year")) {
      reqExp = 1;
    }

    const expDiff = reqExp - candidateExp;
    const isManageable = expDiff <= 1;

    let score = Math.round(
      (totalIdentified > 0 ? (matchedCount / totalIdentified) * 60 : 45) +
      (isManageable ? 35 : 15)
    );

    let status: JobFitAnalysisResult["eligibilityStatus"] = "STRONG_FIT";
    let verdict = "Solid Stack Alignment";

    if (!isManageable) {
      status = "MAJOR_GAP";
      verdict = `Experience Gap — Senior Role (${reqExp}+ Years Required)`;
      score = Math.min(score, 45);
    } else if (score >= 75) {
      status = "PERFECT_FIT";
      verdict = "Exceptional Fit — High Probability Match";
    } else if (score >= 60) {
      status = "STRONG_FIT";
      verdict = "Strong Match — Manageable Up-skilling Needed";
    } else {
      status = "STRETCH_FIT";
      verdict = "Stretch Opportunity — Focus on Portfolio & Quick Learning";
    }

    const whatToLearn: JobFitAnalysisResult["whatToLearn"] = missingSkills.slice(0, 4).map((m) => ({
      skill: m.name,
      priority: m.importance === "critical" ? "High" : "Medium",
      description: `Review fundamental patterns and build a proof-of-concept project with ${m.name}.`,
      estimatedTimeToLearn: m.importance === "critical" ? "1-2 weeks" : "3-5 days",
      suggestedTopics: [`${m.name} core architecture`, `Best practices for production`, `Integration with Next.js/Node`]
    }));

    const result: JobFitAnalysisResult = {
      jobTitle,
      company,
      location,
      overallFitScore: score,
      eligibilityStatus: status,
      verdict,
      fitSummary: `Based on your profile with ${candidateExp} years of hands-on experience and ${matchedSkills.length} matching skills, this position is a ${verdict.toLowerCase()}.`,
      matchedSkills,
      missingSkills,
      whatToLearn,
      experienceAnalysis: {
        candidateExperience: `${candidateExp} years (${candidateSeniority})`,
        requiredExperience: `${reqExp}+ years indicated in job circular`,
        gapDescription: isManageable
          ? `The gap of ${Math.max(0, expDiff)} year(s) is within the manageable 1-year stretch margin.`
          : `This role targets an experienced senior engineer with ${reqExp}+ years, while your profile shows ${candidateExp} years.`,
        isManageableStretch: isManageable,
        recommendation: isManageable
          ? "Emphasize high-ownership projects and production problem-solving in your application."
          : "Be upfront about your high learning velocity and showcase live full-stack demo applications."
      },
      educationAnalysis: {
        candidateEducation: candidateEduStr,
        requiredEducation: "Bachelor's in Computer Science or relevant technical discipline",
        verdict: "Your educational qualifications fulfill this position's baseline criteria."
      },
      languagesAnalysis: {
        matchedLanguages: profile.languages || ["English"],
        note: "Satisfies team communication standards."
      },
      keyStrengths: [
        `Strong proficiency across your core stack: ${matchedSkills.slice(0, 3).map((s) => s.name).join(", ") || "Web development"}`,
        `Formal Computer Science education and verified hands-on projects`,
        `Demonstrated adaptability across modern full-stack workflows`
      ],
      tailoredApplicationPitch: `Dear Hiring Team at ${company},\n\nI am writing to express my eager interest in the ${jobTitle} position. With my background in ${matchedSkills.slice(0, 3).map((s) => s.name).join(", ") || "full-stack development"} and experience building scalable web solutions, I am confident I can immediately add value to ${company}'s engineering objectives.\n\nI would welcome the opportunity to discuss how my hands-on problem-solving and rapid learning capabilities make me a strong candidate for your team.\n\nSincerely,\n${candidateName}`,
      interviewPrepQuestions: [
        {
          question: `How do you optimize performance and data fetching in modern web applications?`,
          category: "Technical",
          whyTheyAsk: `They want to evaluate your understanding of full-stack rendering and database efficiency.`,
          howToAnswer: `Highlight server-side rendering, caching layers, and database query indexing from your projects.`
        },
        {
          question: `Describe a complex bug you solved under tight deadlines.`,
          category: "Behavioral",
          whyTheyAsk: `To test engineering grit and systematic troubleshooting.`,
          howToAnswer: `Walk through your systematic debugging process: reproducing the issue, isolating the root cause, and verifying the fix with automated tests.`
        }
      ],
      analyzedAt: new Date().toISOString(),
      modelUsed: "Rule-Based Heuristic Matcher"
    };

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Evaluation error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to analyze job fit" },
      { status: 500 }
    );
  }
}

export const POST = sandboxed(POST_handler);
