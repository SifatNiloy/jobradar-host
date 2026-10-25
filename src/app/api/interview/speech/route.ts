import { NextRequest, NextResponse } from "next/server";
import { getGeminiApiKey } from "@/services/ai/gemini";
import { InterviewerPersona } from "@/types/interview";

// Voice mappings for Gemini 3.8 Flash TTS
const PERSONA_VOICE_MAP: Record<InterviewerPersona, string> = {
  faang_bar_raiser: "Aoede", // Sophisticated, authoritative, precise female voice
  friendly_lead: "Charon", // Grounded, warm, conversational male voice
  startup_cto: "Fenrir", // Fast-paced, direct, pragmatic male voice
  supportive_mentor: "Kore", // Empathetic, clear, encouraging female voice
};

// In-memory audio cache to guarantee fast response & avoid redundant API calls
const audioCache = new Map<string, { audioBase64: string; mimeType: string }>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text = (body.text || "").trim();
    const persona: InterviewerPersona = body.persona || "friendly_lead";

    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const voiceName = PERSONA_VOICE_MAP[persona] || "Charon";
    const cacheKey = `${voiceName}:${text}`;

    if (audioCache.has(cacheKey)) {
      const cached = audioCache.get(cacheKey)!;
      return NextResponse.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        fromCache: true,
      });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json({ fallbackToNeuralWebSpeech: true });
    }

    // Call Gemini 3.8 Flash TTS
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${apiKey}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const part = data.candidates?.[0]?.content?.parts?.[0];
      const audioBase64 = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || "audio/wav";

      if (audioBase64) {
        audioCache.set(cacheKey, { audioBase64, mimeType });
        return NextResponse.json({
          audioBase64,
          mimeType,
          fromCache: false,
        });
      }
    } else {
      console.warn(`Gemini TTS returned status ${res.status}, falling back to client neural voice.`);
    }

    return NextResponse.json({ fallbackToNeuralWebSpeech: true });
  } catch (error) {
    console.warn("Gemini TTS fetch error, fallback to browser neural voice:", error);
    return NextResponse.json({ fallbackToNeuralWebSpeech: true });
  }
}
