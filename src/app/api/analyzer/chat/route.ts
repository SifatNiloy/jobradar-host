import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, getMemoriesForAIContext } from "@/lib/storage";
import { isGeminiAvailable, generateWithGeminiDetails } from "@/services/ai/gemini";
import { isOllamaAvailable, generateWithOllama, getActiveOllamaModel } from "@/services/ai/ollama";
import { sandboxed } from "@/server/sandbox";

async function POST_handler(req: NextRequest) {
  try {
    const { message, history, jobAnalysis, jobDescription } = await req.json();

    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Missing chat message" }, { status: 400 });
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
    const candidateSkills = profile.skills.map((s) => `${s.name} (${s.confidence}/10)`).join(", ");
    const candidateEdu = (profile.education || []).map((e) => `${e.degree} at ${e.institution}`).join("; ") || "Degree in Computer Science";
    const candidateQuals = (profile.qualifications || []).map((q) => `${q.title} (${q.issuer})`).join("; ") || "Technical Certifications";
    const candidateResume = profile.resume?.extractedText ? profile.resume.extractedText.slice(0, 3000) : "No resume text uploaded.";

    const systemPrompt = `You are a dedicated, high-level Personal Career Coach, Tech Recruiter, and Senior Engineering Mentor assisting ${candidateName}.
You are advising them on a SPECIFIC job opportunity they are analyzing.

CANDIDATE BACKGROUND:
- Name: ${candidateName}
- Target Title: ${candidateTitle}
- Experience: ${candidateExp} years (${candidateSeniority} seniority)
- Location: ${candidateLocation}
- Education: ${candidateEdu}
- Certifications: ${candidateQuals}
- Skills: ${candidateSkills}
- Resume Highlights:
${candidateResume}

${memoryContext}
JOB ANALYSIS CONTEXT:
- Role: ${jobAnalysis?.jobTitle || "Analyzed Role"}
- Company: ${jobAnalysis?.company || "Hiring Organization"}
- Location: ${jobAnalysis?.location || "Unspecified"}
- Overall Match Score: ${jobAnalysis?.overallFitScore || 70}%
- Verdict: ${jobAnalysis?.verdict || "Applicable Position"}
- Matched Skills: ${(jobAnalysis?.matchedSkills || []).map((s: any) => s.name).join(", ") || "Core web stack"}
- Identified Gaps: ${(jobAnalysis?.missingSkills || []).map((s: any) => `${s.name} (${s.reason})`).join("; ") || "None"}
- Recommended Learning: ${(jobAnalysis?.whatToLearn || []).map((w: any) => `${w.skill} [${w.priority} priority]`).join("; ") || "None"}

FULL JOB DESCRIPTION EXCERPT:
${(jobDescription || "").slice(0, 5000)}

COACHING RULES:
1. Always give direct, highly personalized answers based on ${candidateName}'s actual experience (${candidateExp} years) and skills.
2. The 1-Year Stretch Rule: If the job asks for 3 years, affirm it's a manageable 1-year stretch. If it asks for 5+ years (Senior/Lead), be realistic about the seniority gap while giving tactical advice on how to stand out if they still choose to apply.
3. If asked to draft messages (emails, cover letters, LinkedIn outreach), generate polished, ready-to-send copy tailored to the company and role.
4. If asked about interview prep or technical topics, give concise, insightful explanations and concrete code/architecture tips.
5. Format with clean markdown headers, bullet points, and code snippets when helpful.`;

    let conversation = "";
    if (Array.isArray(history)) {
      for (const msg of history.slice(-8)) {
        conversation += `\n${msg.role === "user" ? "Candidate" : "Coach"}: ${msg.content}\n`;
      }
    }
    conversation += `\nCandidate: ${message}\nCoach:`;

    // 1. Google Gemini Flash
    if (isGeminiAvailable()) {
      const geminiResult = await generateWithGeminiDetails({
        prompt: `CONVERSATION:\n${conversation}`,
        systemPrompt,
        temperature: 0.3,
        maxTokens: 1200,
        timeoutMs: 25000
      });

      if (geminiResult && geminiResult.text.trim().length > 0) {
        return NextResponse.json({
          reply: geminiResult.text.trim(),
          model: `${geminiResult.model} (Gemini)`
        });
      }
    }

    // 2. Ollama Fallback
    if (await isOllamaAvailable()) {
      const activeModel = await getActiveOllamaModel();
      const response = await generateWithOllama({
        prompt: `${systemPrompt}\n\n${conversation}`,
        model: activeModel,
        timeoutMs: 25000
      });

      if (response && response.trim().length > 0) {
        return NextResponse.json({
          reply: response.trim(),
          model: activeModel
        });
      }
    }

    // 3. Smart contextual fallback
    const msgLower = message.toLowerCase();
    let reply = "";

    if (msgLower.includes("apply") || msgLower.includes("can i")) {
      const isSenior = (jobAnalysis?.jobTitle || "").toLowerCase().includes("senior");
      if (isSenior && candidateExp <= 2) {
        reply = `### Should You Apply?
**Yes, with caveats:** This role is designated as **Senior**, which typically screens for 4-5+ years of experience, whereas your profile lists **${candidateExp} years**.

**Your Strategy:**
1. Focus your application pitch on your strongest matches: **${(jobAnalysis?.matchedSkills || []).slice(0, 3).map((s: any) => s.name).join(", ")}**.
2. Highlight end-to-end production ownership in your resume and portfolio.
3. Be prepared to discuss architectural trade-offs in interviews to prove seniority of thought.`;
      } else {
        reply = `### Should You Apply?
**Yes, absolutely!** Your overall fit score is **${jobAnalysis?.overallFitScore || 75}%**. Your core stack aligns well with what ${jobAnalysis?.company || "this company"} is looking for.

Tailor your bullet points around **${(jobAnalysis?.matchedSkills || []).slice(0, 3).map((s: any) => s.name).join(", ")}** and submit your application!`;
      }
    } else if (msgLower.includes("outreach") || msgLower.includes("message") || msgLower.includes("cover letter")) {
      reply = `### Direct Outreach Message
Here is a personalized note you can send to a recruiter or engineering manager at **${jobAnalysis?.company || "the company"}**:

> "Hi [Name],
> 
> I noticed you are hiring for the **${jobAnalysis?.jobTitle || "Software Engineer"}** position at ${jobAnalysis?.company || "your team"}. With hands-on experience in **${(jobAnalysis?.matchedSkills || []).slice(0, 3).map((s: any) => s.name).join(", ")}**, I've delivered scalable web features with clean architecture and reliable performance.
> 
> I’d love to connect and learn more about what your engineering team is prioritizing this quarter.
> 
> Best regards,  
> ${candidateName}"`;
    } else {
      reply = `### Coaching Perspective on ${jobAnalysis?.jobTitle || "this role"}
- **Fit Rating:** ${jobAnalysis?.overallFitScore || 75}% (${jobAnalysis?.verdict || "Applicable"})
- **Core Strengths to Emphasize:** ${(jobAnalysis?.matchedSkills || []).slice(0, 4).map((s: any) => s.name).join(", ") || "Full-stack development"}
- **Priority Areas to Review:** ${(jobAnalysis?.missingSkills || []).slice(0, 2).map((s: any) => s.name).join(", ") || "General systems design"}

Feel free to ask me to draft a custom cover letter, prepare for technical interview questions, or evaluate specific requirements in the job description!`;
    }

    return NextResponse.json({
      reply,
      model: "Personal Career Advisor"
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to process coach message" },
      { status: 500 }
    );
  }
}

export const POST = sandboxed(POST_handler);
