import { NextRequest, NextResponse } from "next/server";
import {
  getStoredInterviews,
  saveInterviewSession,
  getInterviewSessionById,
  deleteInterviewSession,
  getStoredProfile,
  getMemoriesForAIContext,
} from "@/lib/storage";
import {
  generateFirstQuestionAI,
  generateAdaptiveNextQuestionAI,
  evaluateInterviewSessionAI,
  handleCandidateInteractionAI,
} from "@/services/ai/interview";
import { synthesizeSpeechAudio, PERSONA_VOICE_MAP } from "@/services/ai/tts";
import { InterviewSession, InterviewTarget } from "@/types/interview";
import { sandboxed } from "@/server/sandbox";

async function GET_handler(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (id) {
      const session = await getInterviewSessionById(id);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      return NextResponse.json({ session });
    }

    const sessions = await getStoredInterviews();
    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("GET /api/interview error:", error);
    return NextResponse.json({ error: "Failed to fetch interviews" }, { status: 500 });
  }
}

async function DELETE_handler(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Session ID required" }, { status: 400 });
    }

    const deleted = await deleteInterviewSession(id);
    return NextResponse.json({ success: deleted });
  } catch (error) {
    console.error("DELETE /api/interview error:", error);
    return NextResponse.json({ error: "Failed to delete interview" }, { status: 500 });
  }
}

async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    const profile = await getStoredProfile();
    const memoryContext = await getMemoriesForAIContext();
    const memories = memoryContext
      ? memoryContext.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.replace(/^- /, ""))
      : [];

    // ========================================================================
    // ACTION: START NEW INTERVIEW
    // ========================================================================
    if (action === "start") {
      const target: InterviewTarget = body.target;
      if (!target || !target.jobTitle) {
        return NextResponse.json({ error: "Invalid interview target" }, { status: 400 });
      }

      const totalQuestions = Math.min(15, Math.max(8, target.totalQuestions || 10));
      target.totalQuestions = totalQuestions;

      // Generate First Question
      const firstQuestion = await generateFirstQuestionAI(target, profile, memories);

      const sessionId = `int-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newSession: InterviewSession = {
        id: sessionId,
        createdAt: new Date().toISOString(),
        target,
        status: "in_progress",
        currentQuestionIndex: 1,
        totalQuestions,
        exchanges: [
          {
            question: firstQuestion,
            candidateAnswer: "",
            timestamp: new Date().toISOString(),
          },
        ],
      };

      // Pre-synthesize speech for Question 1 in parallel with saving session
      const voiceName = target.voiceId || PERSONA_VOICE_MAP[target.persona] || "Charon";
      const [, initialAudio] = await Promise.all([
        saveInterviewSession(newSession),
        synthesizeSpeechAudio(firstQuestion.questionText, voiceName, target.persona, 6000).catch(() => null),
      ]);

      return NextResponse.json({
        session: newSession,
        initialAudio: initialAudio ? {
          audioBase64: initialAudio.audioBase64,
          mimeType: initialAudio.mimeType,
          voiceName: initialAudio.voiceName,
        } : null
      });
    }

    // ========================================================================
    // ACTION: SUBMIT ANSWER OR ASK QUESTION / CLARIFICATION
    // ========================================================================
    if (action === "next") {
      const { sessionId, candidateAnswer, audioDurationSeconds } = body;
      if (!sessionId) {
        return NextResponse.json({ error: "Session ID required" }, { status: 400 });
      }

      const session = await getInterviewSessionById(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }

      const currentIdx = session.exchanges.length - 1;

      // 1. Check if candidate is asking a clarification question or a wrap-up question
      const interaction = await handleCandidateInteractionAI(
        session,
        candidateAnswer || "",
        profile,
        memories
      );

      // Handle Clarification on current question
      if (interaction.type === "clarification") {
        if (!session.exchanges[currentIdx].clarifications) {
          session.exchanges[currentIdx].clarifications = [];
        }
        session.exchanges[currentIdx].clarifications.push({
          candidateQuery: candidateAnswer,
          interviewerReply: interaction.interviewerReply,
          updatedQuestion: interaction.updatedQuestion,
          timestamp: new Date().toISOString(),
        });

        // Update current question with the clarified text
        session.exchanges[currentIdx].question.questionText = interaction.updatedQuestion;
        session.activeClarification = {
          interviewerReply: interaction.interviewerReply,
          updatedQuestion: interaction.updatedQuestion,
        };

        // Pre-synthesize clarification speech in parallel with saving session
        const voiceName = session.target.voiceId || PERSONA_VOICE_MAP[session.target.persona] || "Charon";
        const [, speechAudio] = await Promise.all([
          saveInterviewSession(session),
          synthesizeSpeechAudio(interaction.speechText, voiceName, session.target.persona, 6000).catch(() => null),
        ]);

        return NextResponse.json({
          session,
          isClarification: true,
          interviewerReply: interaction.interviewerReply,
          updatedQuestion: interaction.updatedQuestion,
          speechText: interaction.speechText,
          speechAudio: speechAudio ? {
            audioBase64: speechAudio.audioBase64,
            mimeType: speechAudio.mimeType,
            voiceName: speechAudio.voiceName,
          } : null,
        });
      }

      // Handle Candidate Asking Interviewer a Question during Wrap-up
      if (interaction.type === "wrap_up_dialogue") {
        if (!session.wrapUpDialogues) {
          session.wrapUpDialogues = [];
        }
        session.wrapUpDialogues.push({
          candidateQuestion: candidateAnswer,
          interviewerAnswer: interaction.interviewerAnswer,
          timestamp: new Date().toISOString(),
        });

        session.exchanges[currentIdx].candidateAnswer = candidateAnswer;
        session.activeClarification = undefined;

        // Pre-synthesize wrap up speech in parallel with saving session
        const voiceName = session.target.voiceId || PERSONA_VOICE_MAP[session.target.persona] || "Charon";
        const [, speechAudio] = await Promise.all([
          saveInterviewSession(session),
          synthesizeSpeechAudio(interaction.speechText, voiceName, session.target.persona, 6000).catch(() => null),
        ]);

        return NextResponse.json({
          session,
          isWrapUpDialogue: true,
          interviewerAnswer: interaction.interviewerAnswer,
          hasMoreQuestionsPrompt: interaction.hasMoreQuestionsPrompt,
          speechText: interaction.speechText,
          speechAudio: speechAudio ? {
            audioBase64: speechAudio.audioBase64,
            mimeType: speechAudio.mimeType,
            voiceName: speechAudio.voiceName,
          } : null,
        });
      }

      // 2. Normal Candidate Answer to the Question
      // Store exactly what the candidate said. Empty string = no answer (scored 0).
      // Do NOT substitute a fake placeholder — it fools the zero-answer guard.
      if (currentIdx >= 0) {
        session.exchanges[currentIdx].candidateAnswer = (candidateAnswer || "").trim();
        session.exchanges[currentIdx].audioDurationSeconds = audioDurationSeconds;
      }
      session.activeClarification = undefined;

      // Check if that was the last question
      if (session.currentQuestionIndex >= session.totalQuestions) {
        session.status = "evaluating";
        await saveInterviewSession(session);
        return NextResponse.json({ session, isFinished: true });
      }

      // Generate next question adaptively
      const nextQuestion = await generateAdaptiveNextQuestionAI(
        session,
        candidateAnswer || "",
        profile,
        memories
      );

      session.currentQuestionIndex += 1;
      session.exchanges.push({
        question: nextQuestion,
        candidateAnswer: "",
        timestamp: new Date().toISOString(),
      });

      // Pre-synthesize next question speech in parallel with saving session
      const voiceName = session.target.voiceId || PERSONA_VOICE_MAP[session.target.persona] || "Charon";
      const [, nextAudio] = await Promise.all([
        saveInterviewSession(session),
        synthesizeSpeechAudio(nextQuestion.questionText, voiceName, session.target.persona, 6000).catch(() => null),
      ]);

      return NextResponse.json({
        session,
        isFinished: false,
        nextAudio: nextAudio ? {
          audioBase64: nextAudio.audioBase64,
          mimeType: nextAudio.mimeType,
          voiceName: nextAudio.voiceName,
        } : null,
      });
    }

    // ========================================================================
    // ACTION: EVALUATE INTERVIEW SESSION
    // ========================================================================
    if (action === "evaluate") {
      const { sessionId } = body;
      if (!sessionId) {
        return NextResponse.json({ error: "Session ID required" }, { status: 400 });
      }

      const session = await getInterviewSessionById(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }

      // Run AI evaluation
      const evaluatedData = await evaluateInterviewSessionAI(session, profile);

      const completedSession: InterviewSession = {
        ...session,
        ...evaluatedData,
        status: "completed",
        completedAt: new Date().toISOString(),
      };

      await saveInterviewSession(completedSession);
      return NextResponse.json({ session: completedSession });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/interview error:", error);
    return NextResponse.json({ error: "Failed to process interview action" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
export const DELETE = sandboxed(DELETE_handler);
export const POST = sandboxed(POST_handler);
