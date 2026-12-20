import { NextRequest, NextResponse } from "next/server";
import { synthesizeSpeechAudio, PERSONA_VOICE_MAP } from "@/services/ai/tts";
import { InterviewerPersona } from "@/types/interview";
import { sandboxed } from "@/server/sandbox";

async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const rawText = (body.text || "").trim();
    const persona: InterviewerPersona = body.persona || "friendly_lead";
    const voiceIdOverride: string | undefined = body.voiceId;

    if (!rawText) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const voiceName = voiceIdOverride || PERSONA_VOICE_MAP[persona] || "Charon";

    const result = await synthesizeSpeechAudio(rawText, voiceName, persona);

    if (result) {
      return NextResponse.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        voiceName: result.voiceName,
        modelUsed: result.modelUsed,
        fromCache: result.fromCache,
      });
    }

    // All Gemini TTS models failed — fall back to browser neural speech
    return NextResponse.json({ fallbackToNeuralWebSpeech: true, voiceName });
  } catch (error) {
    console.warn("Gemini TTS API error, falling back to browser neural voice:", error);
    return NextResponse.json({ fallbackToNeuralWebSpeech: true });
  }
}

export const POST = sandboxed(POST_handler);
