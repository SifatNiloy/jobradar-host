import {
  InterviewSession,
  InterviewTarget,
  InterviewQuestion,
  InterviewExchange,
  QuestionEvaluation,
  CategoryBreakdown,
  PreparationRoadmapItem,
  INTERVIEWER_PERSONAS,
  InterviewPhase,
} from "@/types/interview";
import { UserProfile } from "@/types/profile";
import { generateWithGemini, getGeminiApiKey } from "./gemini";

// Helper to determine interview phase based on progress
export function determinePhase(index: number, totalQuestions: number): { phase: InterviewPhase; label: string } {
  const ratio = (index - 1) / Math.max(totalQuestions - 1, 1);

  if (index === 1) {
    return { phase: "introduction", label: "Introduction & Warm-up" };
  } else if (ratio < 0.25) {
    return { phase: "experience", label: "Background & Past Projects" };
  } else if (ratio < 0.6) {
    return { phase: "technical_core", label: "Core Technical Deep Dive" };
  } else if (ratio < 0.8) {
    return { phase: "system_design", label: "Architecture & Problem Solving" };
  } else if (ratio < 0.95) {
    return { phase: "behavioral", label: "Behavioral & STAR Scenario" };
  } else {
    return { phase: "wrap_up", label: "Wrap-up & Candidate Questions" };
  }
}

// System prompt generator for the interviewer persona
function getInterviewerSystemPrompt(
  target: InterviewTarget,
  profile?: UserProfile | null,
  memories?: string[]
): string {
  const persona = INTERVIEWER_PERSONAS[target.persona] || INTERVIEWER_PERSONAS.friendly_lead;
  const memoryContext = memories && memories.length > 0
    ? `\nCandidate Known Context:\n${memories.map((m) => `- ${m}`).join("\n")}`
    : "";

  return `You are ${persona.name}, ${persona.title}.
You are conducting a live, realistic technical and behavioral job interview for the role of "${target.jobTitle}" at "${target.company}".
Interviewer Persona Style: ${persona.style}
Tone: ${persona.tone}
Seniority Level targeted: ${target.seniorityLevel.toUpperCase()}
Target Tech Skills: ${target.skills.join(", ") || "General Software Engineering"}
${target.jobDescription ? `Job Description Excerpt:\n${target.jobDescription.slice(0, 1500)}` : ""}
${profile ? `Candidate Profile: ${profile.name || "Candidate"}, Title: ${profile.title}, Experience: ${profile.yearsOfExperience} yrs` : ""}
${memoryContext}

INTERVIEW GUIDELINES:
1. Act authentically as a real-life human interviewer. Be conversational, professional, and adaptive.
2. Ask ONE clear question at a time. Do NOT ask multiple distinct questions in a single turn.
3. Actively listen to the candidate's previous response. If they mentioned a specific technology, architectural choice, challenge, or tradeoff, dig into it before shifting topics!
4. Match question difficulty strictly to the seniority level (${target.seniorityLevel}).
5. Keep question setup crisp (1 to 3 sentences max) so the candidate can focus on speaking their answer.`;
}

/**
 * Generate Question 1 (Opening question)
 */
export async function generateFirstQuestionAI(
  target: InterviewTarget,
  profile?: UserProfile | null,
  memories?: string[]
): Promise<InterviewQuestion> {
  const phaseInfo = determinePhase(1, target.totalQuestions);
  const persona = INTERVIEWER_PERSONAS[target.persona] || INTERVIEWER_PERSONAS.friendly_lead;

  const prompt = `We are starting Question 1 of ${target.totalQuestions} for the role of ${target.jobTitle} at ${target.company}.
This is the Introduction & Warm-up phase.
Welcome the candidate briefly as ${persona.name} (${persona.title}) and ask a personalized opening question that invites them to introduce themselves and highlight how their background relates to ${target.jobTitle}.

Return ONLY a JSON object strictly matching this format, with no markdown code fences:
{
  "questionText": "Your opening greeting and question here",
  "focusArea": "Professional Background & Role Alignment"
}`;

  const systemPrompt = getInterviewerSystemPrompt(target, profile, memories);

  try {
    const raw = await generateWithGemini({
      prompt,
      systemPrompt,
      temperature: 0.7,
      maxTokens: 350,
      timeoutMs: 15000,
    });

    if (raw) {
      const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);
      return {
        id: `q-1-${Date.now()}`,
        index: 1,
        phase: phaseInfo.phase,
        phaseLabel: phaseInfo.label,
        questionText: parsed.questionText || `Welcome! To start off, could you introduce yourself and tell me what excites you about this ${target.jobTitle} opportunity?`,
        focusArea: parsed.focusArea || "Introduction & Background",
      };
    }
  } catch (err) {
    console.warn("AI Question 1 generation fallback:", err);
  }

  // Resilient heuristic fallback
  return {
    id: `q-1-${Date.now()}`,
    index: 1,
    phase: phaseInfo.phase,
    phaseLabel: phaseInfo.label,
    questionText: `Hello and welcome! I'm glad we could connect today for the ${target.jobTitle} position at ${target.company}. To start off, could you walk me through your background and what motivated you to apply for this role?`,
    focusArea: "Professional Background & Role Alignment",
  };
}

/**
 * Generate Next Question adaptively based on candidate's previous response
 */
export async function generateAdaptiveNextQuestionAI(
  session: InterviewSession,
  lastAnswer: string,
  profile?: UserProfile | null,
  memories?: string[]
): Promise<InterviewQuestion> {
  const nextIndex = session.currentQuestionIndex + 1;
  const phaseInfo = determinePhase(nextIndex, session.totalQuestions);
  const target = session.target;

  // Compile history of previous exchanges to maintain conversation flow
  const recentExchanges = session.exchanges.slice(-3).map((ex, i) => {
    return `[Q${ex.question.index} (${ex.question.focusArea})]: ${ex.question.questionText}\n[Candidate Answer]: ${ex.candidateAnswer.slice(0, 400)}`;
  }).join("\n\n");

  const prompt = `The interview is progressing. We need Question ${nextIndex} of ${session.totalQuestions}.
Phase: ${phaseInfo.label} (${phaseInfo.phase})

Recent Interview Context:
${recentExchanges}
[Latest Candidate Answer to Q${session.currentQuestionIndex}]:
"${lastAnswer.slice(0, 800)}"

INSTRUCTIONS FOR NEXT QUESTION:
1. Actively react to the candidate's last answer (e.g. acknowledge a point or challenge they mentioned).
2. If their last answer touched on an interesting design choice, tech stack component, or omission, ask a logical follow-up that challenges them or probes deeper.
3. Align this question with the current phase (${phaseInfo.label}).
   - If technical_core: Test deep hands-on expertise with ${target.skills.slice(0, 3).join(", ") || "the stack"}, debugging, performance, or edge cases.
   - If system_design: Ask about architecture, scalability, trade-offs, caching, or data modeling.
   - If behavioral: Use the STAR framework (Situation, Task, Action, Result) regarding conflict, tight deadlines, or technical disagreements.
   - If wrap_up: Ask if they have any strategic questions for you or how they approach learning.
4. Keep the question engaging, natural, and realistic.

Return ONLY a JSON object strictly matching this format, with no markdown code fences:
{
  "questionText": "Your reaction and question",
  "focusArea": "Specific skill, concept, or scenario being evaluated",
  "followUpContext": "Short reason why you asked this based on their last answer"
}`;

  const systemPrompt = getInterviewerSystemPrompt(target, profile, memories);

  try {
    const raw = await generateWithGemini({
      prompt,
      systemPrompt,
      temperature: 0.6,
      maxTokens: 400,
      timeoutMs: 16000,
    });

    if (raw) {
      const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);
      return {
        id: `q-${nextIndex}-${Date.now()}`,
        index: nextIndex,
        phase: phaseInfo.phase,
        phaseLabel: phaseInfo.label,
        questionText: parsed.questionText || "Could you expand on the technical trade-offs you encountered when implementing that solution?",
        focusArea: parsed.focusArea || phaseInfo.label,
        followUpContext: parsed.followUpContext,
      };
    }
  } catch (err) {
    console.warn("AI Adaptive Next Question fallback:", err);
  }

  // Resilient Heuristic Fallbacks based on phase
  const fallbackQuestions: Record<InterviewPhase, { text: string; focus: string }> = {
    introduction: {
      text: "Could you highlight a significant project you recently shipped and the core technologies you used?",
      focus: "Project Experience",
    },
    experience: {
      text: `In your previous work with ${target.skills[0] || "modern applications"}, what has been one of the toughest technical bugs or production incidents you had to diagnose and resolve?`,
      focus: "Debugging & Problem Diagnosis",
    },
    technical_core: {
      text: `Let's drill into ${target.skills[nextIndex % target.skills.length] || "concurrency and state management"}. How do you ensure high performance, maintainability, and clean code boundaries when scaling this?`,
      focus: "Core Technical Mastery & Code Design",
    },
    system_design: {
      text: "Imagine we have high concurrent traffic hitting our core API. How would you design the architecture, caching strategy, and database access to handle sudden spikes reliably?",
      focus: "High-Scale System Architecture",
    },
    behavioral: {
      text: "Tell me about a time you strongly disagreed with a product requirement or an engineering decision made by a teammate. How did you handle the situation and what was the outcome?",
      focus: "Teamwork, Communication & Conflict Resolution",
    },
    situational: {
      text: "If you were assigned a legacy codebase with little documentation and a tight release deadline, how would you prioritize your work and deliver safely?",
      focus: "Execution Under Uncertainty",
    },
    wrap_up: {
      text: "We're reaching the end of our session! What questions do you have for me regarding our engineering culture, technology roadmap, or team dynamics?",
      focus: "Candidate Inquisitiveness & Culture Fit",
    },
  };

  const selectedFallback = fallbackQuestions[phaseInfo.phase] || fallbackQuestions.technical_core;

  return {
    id: `q-${nextIndex}-${Date.now()}`,
    index: nextIndex,
    phase: phaseInfo.phase,
    phaseLabel: phaseInfo.label,
    questionText: selectedFallback.text,
    focusArea: selectedFallback.focus,
  };
}

export type CandidateInteractionResult =
  | {
      type: "clarification";
      interviewerReply: string;
      updatedQuestion: string;
      speechText: string;
    }
  | {
      type: "wrap_up_dialogue";
      interviewerAnswer: string;
      speechText: string;
      hasMoreQuestionsPrompt: string;
    }
  | {
      type: "answer";
    };

/**
 * Handles conversational inquiries:
 * - Detects if candidate asks a question during wrap-up (answers in character)
 * - Detects if candidate asks for clarification on a question (clarifies and updates question)
 * - Returns { type: "answer" } if candidate gave their actual technical/behavioral answer
 */
export async function handleCandidateInteractionAI(
  session: InterviewSession,
  candidateInput: string,
  profile?: UserProfile | null,
  memories?: string[]
): Promise<CandidateInteractionResult> {
  const currentExchange = session.exchanges[session.exchanges.length - 1];
  const currentQ = currentExchange?.question;
  const isWrapUp = session.currentQuestionIndex >= session.totalQuestions || currentQ?.phase === "wrap_up";
  const persona = INTERVIEWER_PERSONAS[session.target.persona] || INTERVIEWER_PERSONAS.friendly_lead;
  const target = session.target;

  const cleanedInput = candidateInput.trim();
  const lower = cleanedInput.toLowerCase();

  // If candidate explicitly says no questions during wrap-up
  if (isWrapUp && (
    lower.startsWith("no") ||
    lower.includes("no questions") ||
    lower.includes("all good") ||
    lower.includes("that is all") ||
    lower.includes("that covers it") ||
    lower.includes("nope") ||
    lower.includes("nothing else")
  )) {
    return { type: "answer" };
  }

  const prompt = `You are ${persona.name}, ${persona.title} at ${target.company}.
You are in the middle of conducting an interview for ${target.jobTitle}.
Current Question #${session.currentQuestionIndex} (${currentQ?.phaseLabel}):
"${currentQ?.questionText}"

The candidate just spoken this input:
"${cleanedInput}"

YOUR TASK:
Determine what the candidate is doing:
1. "wrap_up_dialogue": The candidate is asking YOU (the interviewer) a question about ${target.company}, the team, the role, engineering culture, tech stack, on-call, or roadmap.
2. "clarification": The candidate is asking for clarification, constraints, hints, or scope assumptions on the CURRENT question before providing their final answer (e.g., "Can I assume...", "Is this read-heavy or write-heavy?", "What do you mean by...", "Should I focus on...?").
3. "answer": The candidate is directly providing their technical or behavioral answer to the question (even if they cite questions rhetorically).

If "wrap_up_dialogue":
Provide a rich, authentic, and compelling answer as ${persona.name} representing ${target.company}. Share realistic insights into how engineering works here (CI/CD, RFCs, team autonomy, architecture), and invite any final thoughts.

If "clarification":
Respond warmly and in-character to clarify their specific question, set clear realistic parameters or constraints, and provide a restructured/updated question so they can now give their answer.

Return ONLY a JSON object matching this schema with NO markdown code fences:
{
  "intent": "wrap_up_dialogue" | "clarification" | "answer",
  "interviewerReply": "If clarification: your helpful in-character explanation clarifying the context or constraints",
  "updatedQuestion": "If clarification: the refreshed question clearly stated with the new constraints included",
  "interviewerAnswer": "If wrap_up_dialogue: your detailed, authentic answer about ${target.company} and engineering practices",
  "speechText": "The exact spoken words you say to the candidate out loud"
}`;

  const systemPrompt = getInterviewerSystemPrompt(target, profile, memories);

  try {
    const raw = await generateWithGemini({
      prompt,
      systemPrompt,
      temperature: 0.6,
      maxTokens: 500,
      timeoutMs: 15000,
    });

    if (raw) {
      const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);

      if (parsed.intent === "wrap_up_dialogue" && parsed.interviewerAnswer) {
        return {
          type: "wrap_up_dialogue",
          interviewerAnswer: parsed.interviewerAnswer,
          speechText: parsed.speechText || parsed.interviewerAnswer,
          hasMoreQuestionsPrompt: "Do you have any other questions for me about our team or engineering practices before we wrap up?",
        };
      }

      if (parsed.intent === "clarification" && parsed.interviewerReply) {
        return {
          type: "clarification",
          interviewerReply: parsed.interviewerReply,
          updatedQuestion: parsed.updatedQuestion || currentQ?.questionText || "How would you solve this given those constraints?",
          speechText: parsed.speechText || `${parsed.interviewerReply} ${parsed.updatedQuestion}`,
        };
      }
    }
  } catch (err) {
    console.warn("handleCandidateInteractionAI error:", err);
  }

  // Fallback heuristic if Gemini fails or is slow:
  const hasQuestionMark = cleanedInput.includes("?");
  const hasClarifyKeyword = /clarif|assume|mean by|focus on|read heavy|write heavy|scale/i.test(cleanedInput);

  if (isWrapUp && (hasQuestionMark || cleanedInput.length > 20)) {
    const fallbackAnswer = `At ${target.company}, our engineering teams operate with high ownership and autonomy. We focus heavily on clean architecture, comprehensive automated testing, and blameless postmortems. For this ${target.jobTitle} position, you'd collaborate closely with both product and infrastructure engineers on high-impact projects. Does that give you a good idea of our workflow, or is there anything else I can share?`;
    return {
      type: "wrap_up_dialogue",
      interviewerAnswer: fallbackAnswer,
      speechText: fallbackAnswer,
      hasMoreQuestionsPrompt: "Do you have any other questions for me before we conclude?",
    };
  }

  if (!isWrapUp && (hasClarifyKeyword || (hasQuestionMark && cleanedInput.length < 120))) {
    const fallbackClarify = `Good question to ask! Assume we are designing for production scale with high availability across multiple zones.`;
    const fallbackUpdated = `Given those high availability constraints, how would you approach the core architecture and implementation for this?`;
    return {
      type: "clarification",
      interviewerReply: fallbackClarify,
      updatedQuestion: fallbackUpdated,
      speechText: `${fallbackClarify} ${fallbackUpdated}`,
    };
  }

  return { type: "answer" };
}

/**
 * Full Session Evaluation: Analyzes all Q&A pairs, scores on scale of 100,
 * provides question-by-question breakdown, ideal answers, and preparation roadmap.
 */
export async function evaluateInterviewSessionAI(
  session: InterviewSession,
  profile?: UserProfile | null
): Promise<Partial<InterviewSession>> {
  const exchangesText = session.exchanges.map((ex, i) => {
    return `### Question ${ex.question.index} (${ex.question.phaseLabel} - Focus: ${ex.question.focusArea}):
Interviewer: "${ex.question.questionText}"
Candidate Answer: "${ex.candidateAnswer || "(No answer provided)"}"`;
  }).join("\n\n");

  const prompt = `You are a Senior Bar Raiser and Technical Hiring Committee Lead.
Evaluate this completed mock interview session for the candidate targeting the position:
Role: ${session.target.jobTitle}
Company: ${session.target.company}
Target Seniority: ${session.target.seniorityLevel.toUpperCase()}
Key Skills: ${session.target.skills.join(", ")}

Here is the full interview transcript:
${exchangesText}

YOUR EVALUATION TASK:
Evaluate each answer fairly but with high standards matching ${session.target.seniorityLevel} level expectations.
Calculate an overall mark out of 100 based on weighted performance across questions.
For each question, assign a score (0 to 10), verdict, 2 strengths, 2 improvement points, and a concise 2-3 sentence 'idealAnswer' that would score 10/10 in a top-tier interview.

Return a valid JSON object strictly matching this schema with NO markdown code fences:
{
  "overallScore": 84,
  "hiringVerdict": "Strong Hire" | "Hire" | "Leaning Hire" | "Leaning No Hire" | "No Hire",
  "executiveSummary": "2-3 crisp sentences summarizing the candidate's interview performance, core strengths, and main growth areas.",
  "categoryBreakdown": {
    "technicalAccuracy": 85,
    "communicationClarity": 80,
    "problemSolving": 88,
    "experienceDepth": 82,
    "behavioralCulture": 90
  },
  "keyStrengths": [
    "Specific strength 1 with evidence from their answers",
    "Specific strength 2 with evidence",
    "Specific strength 3 with evidence"
  ],
  "criticalGaps": [
    "Specific gap or improvement area 1",
    "Specific gap or improvement area 2"
  ],
  "roadmap": [
    {
      "topic": "System Design / Specific Tech",
      "priority": "High" | "Medium" | "Low",
      "recommendation": "Concrete actionable practice advice to be 100% ready for real interviews"
    }
  ],
  "questionEvaluations": [
    {
      "questionIndex": 1,
      "score": 8,
      "verdict": "Good",
      "strengths": ["Clear introduction", "Mentioned relevant tech stack"],
      "improvements": ["Could quantify achievements with metrics"],
      "idealAnswer": "High quality model answer demonstrating depth and conciseness."
    }
  ]
}`;

  try {
    const raw = await generateWithGemini({
      prompt,
      temperature: 0.2,
      maxTokens: 2500,
      timeoutMs: 30000,
    });

    if (raw) {
      const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);

      // Merge question evaluations back into exchanges
      const updatedExchanges = session.exchanges.map((ex) => {
        const evalItem = Array.isArray(parsed.questionEvaluations)
          ? parsed.questionEvaluations.find((qe: { questionIndex: number }) => qe.questionIndex === ex.question.index)
          : null;

        const evaluation: QuestionEvaluation = {
          score: typeof evalItem?.score === "number" ? Math.min(10, Math.max(0, evalItem.score)) : 7,
          verdict: evalItem?.verdict || "Adequate",
          strengths: Array.isArray(evalItem?.strengths) && evalItem.strengths.length > 0
            ? evalItem.strengths
            : ["Structured communication", "Directly addressed the question"],
          improvements: Array.isArray(evalItem?.improvements) && evalItem.improvements.length > 0
            ? evalItem.improvements
            : ["Provide more concrete metrics and architectural trade-offs"],
          idealAnswer: evalItem?.idealAnswer || "A complete answer would articulate the core architectural choices, operational tradeoffs, and concrete performance impact.",
        };

        return {
          ...ex,
          evaluation,
        };
      });

      return {
        overallScore: typeof parsed.overallScore === "number" ? Math.min(100, Math.max(0, parsed.overallScore)) : 78,
        hiringVerdict: parsed.hiringVerdict || "Hire",
        executiveSummary: parsed.executiveSummary || "The candidate displayed solid domain knowledge and thoughtful problem-solving throughout the interview.",
        categoryBreakdown: {
          technicalAccuracy: parsed.categoryBreakdown?.technicalAccuracy || 78,
          communicationClarity: parsed.categoryBreakdown?.communicationClarity || 80,
          problemSolving: parsed.categoryBreakdown?.problemSolving || 82,
          experienceDepth: parsed.categoryBreakdown?.experienceDepth || 75,
          behavioralCulture: parsed.categoryBreakdown?.behavioralCulture || 85,
        },
        keyStrengths: Array.isArray(parsed.keyStrengths) ? parsed.keyStrengths : ["Articulate communication", "Good foundational knowledge"],
        criticalGaps: Array.isArray(parsed.criticalGaps) ? parsed.criticalGaps : ["Deepen architectural trade-off discussion"],
        roadmap: Array.isArray(parsed.roadmap) ? parsed.roadmap : [
          {
            topic: "System Scalability & Edge Cases",
            priority: "High",
            recommendation: "Practice articulating load-balancing and caching tradeoffs under high traffic scenarios.",
          },
        ],
        exchanges: updatedExchanges,
        status: "completed",
        completedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn("AI Evaluation failed, using intelligent heuristic evaluation:", err);
  }

  // Resilient heuristic evaluation calculation
  let totalScore = 0;
  const updatedExchanges = session.exchanges.map((ex) => {
    const wordCount = ex.candidateAnswer.trim().split(/\s+/).filter(Boolean).length;
    let score = 5;
    if (wordCount > 80) score += 3;
    else if (wordCount > 35) score += 2;
    else if (wordCount < 10) score = Math.max(2, score - 2);

    // Bonus if mentioned skills or keywords
    const matchesSkill = session.target.skills.some((sk) =>
      ex.candidateAnswer.toLowerCase().includes(sk.toLowerCase())
    );
    if (matchesSkill && score < 9) score += 1;

    totalScore += score;

    const evaluation: QuestionEvaluation = {
      score,
      verdict: score >= 9 ? "Exceptional" : score >= 7 ? "Good" : score >= 5 ? "Adequate" : "Needs Improvement",
      strengths: [
        "Directly addressed the interviewer's question with clarity.",
        wordCount > 50 ? "Provided detailed context and relevant reasoning." : "Concise and to the point.",
      ],
      improvements: [
        "Include more concrete metrics, numbers, or performance benchmarks.",
        "Highlight alternative approaches and why you opted against them.",
      ],
      idealAnswer: `In a top-tier interview for ${session.target.jobTitle}, an ideal answer articulates the technical principles behind the solution, cites specific production examples, and clearly highlights the outcome.`,
    };

    return {
      ...ex,
      evaluation,
    };
  });

  const averageScore = Math.round((totalScore / (session.exchanges.length * 10)) * 100);
  const normalizedOverall = Math.max(40, Math.min(95, averageScore));

  const verdict =
    normalizedOverall >= 88 ? "Strong Hire" :
    normalizedOverall >= 78 ? "Hire" :
    normalizedOverall >= 68 ? "Leaning Hire" :
    normalizedOverall >= 55 ? "Leaning No Hire" : "No Hire";

  return {
    overallScore: normalizedOverall,
    hiringVerdict: verdict,
    executiveSummary: `Candidate completed a ${session.totalQuestions}-question mock interview for ${session.target.jobTitle}. Demonstrated practical experience with good potential, scoring ${normalizedOverall}/100.`,
    categoryBreakdown: {
      technicalAccuracy: Math.min(100, normalizedOverall + 2),
      communicationClarity: normalizedOverall,
      problemSolving: Math.min(100, normalizedOverall + 4),
      experienceDepth: Math.max(50, normalizedOverall - 5),
      behavioralCulture: Math.min(100, normalizedOverall + 5),
    },
    keyStrengths: [
      "Demonstrated practical familiarity with modern engineering paradigms",
      "Communicated thoughtfully under interview conditions",
      "Exhibited readiness to tackle technical and situational challenges",
    ],
    criticalGaps: [
      "Deepen quantitative metrics when explaining past achievements",
      "Elaborate more on error handling, concurrency, and performance bottlenecks",
    ],
    roadmap: [
      {
        topic: "STAR Framework Mastery",
        priority: "High",
        recommendation: "Structure behavioral responses clearly: Situation (10%), Task (10%), Action (60%), Result (20%).",
      },
      {
        topic: `${session.target.skills[0] || "Architecture"} Deep Dive`,
        priority: "Medium",
        recommendation: "Review edge cases and trade-offs of major technical choices to impress senior interviewers.",
      },
    ],
    exchanges: updatedExchanges,
    status: "completed",
    completedAt: new Date().toISOString(),
  };
}

/**
 * Transcribe candidate audio using Gemini multimodal audio model
 */
export async function transcribeAudioAI(audioBase64: string, mimeType: string = "audio/webm"): Promise<string | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || "audio/webm",
                  data: audioBase64,
                },
              },
              {
                text: "Transcribe the spoken words in this audio exactly as uttered by the speaker. Do not add commentary or explanations. Return only the raw transcription text.",
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return text ? text.trim() : null;
    }
  } catch (err) {
    console.warn("Gemini audio transcription error:", err);
  }

  return null;
}
