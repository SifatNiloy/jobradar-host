import { NextRequest, NextResponse } from "next/server";
import { generateWithOllama, getActiveOllamaModel, isOllamaAvailable } from "@/services/ai/ollama";
import { isGeminiAvailable, generateWithGeminiDetails } from "@/services/ai/gemini";
import { getStoredProfile, getMemoriesForAIContext } from "@/lib/storage";
import { Job } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { sandboxed } from "@/server/sandbox";

async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, job, history } = body as {
      message: string;
      job: Job;
      history?: { role: "user" | "assistant"; content: string }[];
    };

    if (!message || !job) {
      return NextResponse.json({ error: "Missing message or job context" }, { status: 400 });
    }

    // Load candidate's real profile for personalized coaching
    let profile = null;
    let memoryContext = "";
    try {
      profile = await getStoredProfile();
    } catch {
      profile = null;
    }
    try {
      memoryContext = await getMemoriesForAIContext();
    } catch {
      memoryContext = "";
    }

    const isAvailable = await isOllamaAvailable();
    const activeModel = await getActiveOllamaModel();

    const jobTitle = decodeHtmlEntities(job.title);
    const jobCompany = decodeHtmlEntities(job.company);
    const jobDesc = decodeHtmlEntities(job.description || "");

    const candidateSkills = (profile?.skills || [])
      .map((s) => `${s.name} (${s.confidence}/10)`)
      .join(", ") || "Full-stack developer stack";

    const candidateProfileContext = profile
      ? `
CANDIDATE BACKGROUND:
- Candidate Name: ${profile.name || "Candidate"}
- Professional Title: ${profile.title || "Full Stack Software Engineer"}
- Experience Level: ${profile.yearsOfExperience ?? 3} years (${profile.seniorityLevel || "Mid-level"})
- Current Location: ${profile.currentLocation || "Worldwide"} (Remote preference: ${profile.remotePreference || "Remote"})
- Target Roles: ${(profile.preferredTitles || []).join(", ") || profile.title || "Software Engineer"}
- Profile Summary: "${profile.bio || "Passionate engineer building fast, modern web and software applications."}"
- Genuine Skills Matrix & Confidence: ${candidateSkills}
`
      : "";

    const matchAnalysisContext = job.match
      ? `
COMPUTED JOB-CANDIDATE MATCH DATA:
- Match Score: ${job.match.overallScore}% (${job.match.eligibilityVerdict || "Applicable"})
- Candidate Strong Skill Matches: ${(job.match.strongMatches || []).join(", ") || "General stack"}
- Candidate Skill Gaps: ${(job.match.missingSkills || []).join(", ") || "None identified"}
- Skill Match Score: ${job.match.skillScore}% | Experience Score: ${job.match.experienceScore}%
- AI Fit Explanation: ${job.match.aiExplanation || "Profile aligns with primary role requirements."}
${job.match.applicationTips && job.match.applicationTips.length > 0 ? `- Recommended Strategy: ${job.match.applicationTips.join(" ")}` : ""}
`
      : "";

    const systemPrompt = `You are a high-level Technical Career Advisor, Recruiter, and Interview Coach assisting a candidate who is evaluating this specific job opening.

${candidateProfileContext}

${memoryContext}
JOB DETAILS:
- Role: ${jobTitle}
- Company: ${jobCompany}
- Location & Arrangement: ${job.location} (${job.remoteType})
- Seniority Level: ${job.seniorityLevel || "Mid-level"}
- Disclosed Compensation: ${job.salaryMin ? `${job.salaryMin} - ${job.salaryMax} ${job.salaryCurrency || 'USD'} ${job.salaryPeriod || 'yearly'}` : "Not publicly disclosed"}
- Required Skills: ${(job.requiredSkills || []).join(", ") || "Engineering requirements in description"}
- Preferred Skills: ${(job.preferredSkills || []).join(", ") || "Modern web stack"}
- Verified Direct Posting URL: ${job.sourceUrl}

${matchAnalysisContext}

FULL JOB DESCRIPTION:
${jobDesc.slice(0, 12000)}

COACHING DIRECTIVES:
1. Always ground your responses in BOTH the job description and the candidate's genuine background.
2. APPLICATION STATUS & DEADLINES:
   - If asked whether the job is taking applications, open, or active:
   - Check the job description and metadata for closed signals (e.g. "no longer accepting applications", "closed", "deadline passed", or an application deadline date in the past).
   - If closed or past deadline, explicitly tell the candidate that applications have closed or the deadline has passed.
   - Remind the candidate that web postings and LinkedIn circulars can close rapidly, so they should always check the live source link before spending time on an application.
3. QUALIFICATION & EXPERIENCE GAP EVALUATION:
   - Compare candidate's genuine experience (${profile?.yearsOfExperience ?? 2} years, ${profile?.seniorityLevel || "junior"}) against the role requirements (${job.seniorityLevel || "mid"}, ${job.experienceMin ? `${job.experienceMin}+ years` : "role requirements"}).
   - The 1-Year Stretch Rule: If the gap between required experience and candidate experience is 1 year (e.g. 3 years required vs 2 years candidate), it is a manageable stretch. If the gap is > 1 year (e.g. 4-8 years required for a Senior title vs 2 years candidate), be completely honest: explain that while their tech stack aligns, this is a significant experience gap (> 1 year) that enterprise recruiters often filter on.
   - Never claim an 80% "Ready to Apply" status for a Senior position when the candidate is a Junior with a 2+ year experience gap.
4. If asked to draft a cover letter, application pitch, or outreach message:
   - Use the candidate's actual name and genuine skills.
   - Weave their relevant skills directly into the company's stated mission, tech stack, and engineering culture.
   - If they have experience gaps, explain tactically how they can highlight high-velocity project outcomes and fast learning.
5. If asked about interview preparation:
   - Give 3-4 realistic, role-specific technical and behavioral questions tailored to this position and company stack.
6. Formatting & Tone:
   - Professional, objective, insightful, and directly actionable.
   - Use markdown headers (###), bold text, bullet points, and clean blockquotes for readability.`;

    // Format chat history (keep last 12 messages for rich multi-turn context)
    let conversation = "";
    if (history && history.length > 0) {
      for (const msg of history.slice(-12)) {
        const speaker = msg.role === "user" ? "Candidate" : "AI Advisor";
        conversation += `\n${speaker}: ${msg.content}\n`;
      }
    }
    conversation += `\nCandidate: ${message}\nAI Advisor:`;

    // 1. Primary AI Model: Google AI Studio Gemini Flash
    if (isGeminiAvailable()) {
      const prompt = `CONVERSATION HISTORY:${conversation}\n\nLATEST CANDIDATE QUESTION: ${message}`;
      const geminiResult = await generateWithGeminiDetails({
        prompt,
        systemPrompt,
        temperature: 0.3,
        maxTokens: 1500,
        timeoutMs: 25000
      });

      if (geminiResult && geminiResult.text.trim().length > 0) {
        return NextResponse.json({
          reply: geminiResult.text.trim(),
          model: `${geminiResult.model} (Gemini)`
        });
      }
    }

    // 2. Offline Fallback: Local Ollama
    if (isAvailable) {
      const prompt = `${systemPrompt}\n\nCONVERSATION HISTORY:${conversation}`;
      const response = await generateWithOllama({
        prompt,
        model: activeModel,
        timeoutMs: 30000
      });

      if (response && response.trim().length > 0) {
        return NextResponse.json({
          reply: response.trim(),
          model: activeModel
        });
      }
    }

    // High quality intelligent fallback if LLM is offline or busy
    const queryLower = message.toLowerCase();
    const candidateName = profile?.name || "Candidate";
    const topSkills = (job.match?.strongMatches || (profile?.skills || []).map((s) => s.name)).slice(0, 3).join(", ") || "modern web development";
    const gapSkills = (job.match?.missingSkills || []).slice(0, 2).join(" & ");

    let fallbackReply = `Regarding **${jobTitle}** at **${jobCompany}**:\n\n`;
    if (queryLower.includes("cover letter") || queryLower.includes("apply") || queryLower.includes("pitch")) {
      fallbackReply += `Here is a tailored application pitch for this role:\n\n` +
        `> "Dear Hiring Team at ${jobCompany},\n>\n` +
        `> I am writing to express my strong enthusiasm for the **${jobTitle}** position. With hands-on proficiency in **${topSkills}**, I have built scalable applications and delivered robust software solutions. I am energized by ${jobCompany}'s mission and would welcome the chance to contribute to your engineering goals.\n>\n` +
        `> Sincerely,\n> ${candidateName}"\n\n` +
        `**Key Strategy:** Emphasize your work with **${topSkills}**${gapSkills ? ` and address **${gapSkills}** by highlighting rapid adaptability` : ""}. Link directly to your portfolio and live demos.`;
    } else if (queryLower.includes("salary") || queryLower.includes("pay")) {
      fallbackReply += job.salaryMin 
        ? `The disclosed compensation range is **${job.salaryMin} - ${job.salaryMax} ${job.salaryCurrency || 'USD'} ${job.salaryPeriod || 'yearly'}**.`
        : `Salary is not explicitly stated in the public listing. For ${job.seniorityLevel || 'mid-level'} roles in ${job.location}, competitive market compensation typically aligns with candidate experience and skill depth.`;
    } else if (queryLower.includes("fit") || queryLower.includes("match") || queryLower.includes("chance")) {
      fallbackReply += `Your computed match score is **${job.match?.overallScore || 75}%**.\n\n` +
        `**Key Strengths:** ${(job.match?.strongMatches || [topSkills]).join(", ") || "Relevant tech stack"}.\n\n` +
        (gapSkills ? `**Areas to Address:** Highlight quick learning in **${gapSkills}**.\n\n` : "") +
        `**Verdict:** ${job.match?.eligibilityVerdict || "Strong fit — Tailor your resume and apply directly."}`;
    } else {
      fallbackReply += `This position focuses on **${jobTitle}** with key requirements in **${(job.requiredSkills || []).join(", ") || "core technologies"}**.\n\n` +
        `You can ask me to:\n` +
        `- Draft a personalized cover letter matching your ${topSkills} background\n` +
        `- Outline the top 3 interview questions this team will ask\n` +
        `- Break down culture and company details from the full description\n` +
        `- Advise on how to address missing requirements like ${gapSkills || "specialized libraries"}`;
    }

    return NextResponse.json({
      reply: fallbackReply,
      model: isAvailable ? activeModel : "Rule-Based Assistant"
    });
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}

export const POST = sandboxed(POST_handler);
