import { NextRequest, NextResponse } from "next/server";
import { generateWithOllama, getActiveOllamaModel, isOllamaAvailable } from "@/services/ai/ollama";
import { isGeminiAvailable, generateWithGeminiDetails } from "@/services/ai/gemini";
import { Job } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";

export async function POST(req: NextRequest) {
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

    const isAvailable = await isOllamaAvailable();
    const activeModel = await getActiveOllamaModel();

    const jobTitle = decodeHtmlEntities(job.title);
    const jobCompany = decodeHtmlEntities(job.company);
    const jobDesc = decodeHtmlEntities(job.description);

    const systemPrompt = `You are a helpful, expert AI Career Coach and Technical Advisor assisting a candidate who is evaluating this job opening.
Job Details:
- Title: ${jobTitle}
- Company: ${jobCompany}
- Location: ${job.location} (${job.remoteType})
- Experience: ${job.experienceMin || 1}-${job.experienceMax || 5} years
- Required Skills: ${(job.requiredSkills || []).join(", ") || "Fullstack"}
- Preferred Skills: ${(job.preferredSkills || []).join(", ") || "Modern web stack"}
- Salary: ${job.salaryMin ? `${job.salaryMin} - ${job.salaryMax} ${job.salaryCurrency || 'USD'}` : "Not disclosed"}
- Match Score: ${job.match?.overallScore || "N/A"}%
- Match Analysis: ${job.match?.aiExplanation || "Aligned with profile."}
- Direct URL: ${job.sourceUrl}

Description:
${jobDesc.slice(0, 1500)}

Instructions:
- Provide clear, insightful, practical answers directly addressing the user's questions about this role, requirements, company, interview tips, or cover letter drafts.
- Keep tone professional, encouraging, and highly specific to this job.
- Use markdown formatting, bullet points, and clean spacing.
- If the user asks about applying, suggest how they can tailor their application to stand out.`;

    // Format chat history
    let conversation = "";
    if (history && history.length > 0) {
      for (const msg of history.slice(-6)) {
        conversation += `\n${msg.role === "user" ? "Candidate" : "AI Advisor"}: ${msg.content}\n`;
      }
    }
    conversation += `\nCandidate: ${message}\nAI Advisor:`;

    // 1. Primary AI Model: Google AI Studio Gemini Flash
    if (isGeminiAvailable()) {
      const prompt = `Conversation History:${conversation}\n\nCandidate Question: ${message}`;
      const geminiResult = await generateWithGeminiDetails({
        prompt,
        systemPrompt,
        temperature: 0.3,
        maxTokens: 1000,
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
      const prompt = `${systemPrompt}\n\nConversation History:${conversation}`;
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

    // High quality intelligent fallback if Ollama is starting up or temporarily busy
    const queryLower = message.toLowerCase();
    let fallbackReply = `Regarding **${jobTitle}** at **${jobCompany}**:\n\n`;
    if (queryLower.includes("cover letter") || queryLower.includes("apply") || queryLower.includes("pitch")) {
      fallbackReply += `Here is a tailored application pitch for this role:\n\n` +
        `> "Dear Hiring Team at ${jobCompany},\n>\n` +
        `> I am writing to express my strong interest in the **${jobTitle}** position. With hands-on experience in ${(job.requiredSkills || ["modern software development"]).slice(0, 3).join(", ")}, I have built scalable applications and delivered robust software solutions. I am excited about ${jobCompany}'s mission and would love to contribute to your engineering goals.\n>\n` +
        `> Thank you for considering my application."\n\n` +
        `**Key Tips:** Highlight your experience with ${(job.requiredSkills || []).slice(0, 2).join(" & ")} and provide live portfolio links when applying.`;
    } else if (queryLower.includes("salary") || queryLower.includes("pay")) {
      fallbackReply += job.salaryMin 
        ? `The disclosed compensation range is **${job.salaryMin} - ${job.salaryMax} ${job.salaryCurrency || 'USD'} ${job.salaryPeriod || 'yearly'}**.`
        : `Salary is not explicitly stated in the public listing. For ${job.seniorityLevel || 'mid-level'} roles in ${job.location}, competitive market compensation typically aligns with candidate experience and skill depth.`;
    } else if (queryLower.includes("fit") || queryLower.includes("match") || queryLower.includes("chance")) {
      fallbackReply += `Your computed match score is **${job.match?.overallScore || 75}%**.\n\n` +
        `**Strengths:** ${(job.match?.strongMatches || job.requiredSkills || []).join(", ") || "Relevant tech stack"}.\n\n` +
        `**Recommendation:** Review the requirements in the overview and emphasize your problem-solving experience in your resume.`;
    } else {
      fallbackReply += `This position focuses on **${jobTitle}** with key requirements in **${(job.requiredSkills || []).join(", ")}**.\n\n` +
        `You can ask me to:\n` +
        `- Draft a customized cover letter for this role\n` +
        `- Analyze required interview preparation questions\n` +
        `- Explain specific technologies mentioned in the job description\n` +
        `- Advise on salary negotiation and portfolio positioning`;
    }

    return NextResponse.json({
      reply: fallbackReply,
      model: isAvailable ? activeModel : "JobRadar AI Agent"
    });
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Failed to process chat message: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}
