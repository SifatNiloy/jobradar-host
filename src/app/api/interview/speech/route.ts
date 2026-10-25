import { NextRequest, NextResponse } from "next/server";
import { getGeminiApiKey } from "@/services/ai/gemini";
import { InterviewerPersona } from "@/types/interview";

/**
 * Male voice mappings — chosen for deep, natural, human-like quality.
 *
 * Voice characteristics (from Gemini voice library):
 *  - Orus      : Calm, firm, authoritative — perfect for senior FAANG bar raiser
 *  - Charon    : Warm, grounded, conversational — great for friendly engineering lead
 *  - Fenrir    : Passionate, energetic, direct — ideal for startup CTO
 *  - Iapetus   : Clear, clean, measured — excellent for supportive mentor
 */
const PERSONA_VOICE_MAP: Record<InterviewerPersona, string> = {
  faang_bar_raiser: "Orus",       // Authoritative, calm, firm — commands respect
  friendly_lead: "Charon",        // Warm, professional, conversational
  startup_cto: "Fenrir",          // Fast-paced, passionate, direct
  supportive_mentor: "Iapetus",   // Clear, measured, encouraging
};

/**
 * TTS model fallback chain — try in order until one succeeds.
 * Models have separate quota buckets on the free tier.
 */
const TTS_MODELS = [
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-2.5-pro-preview-tts",
];

// In-memory audio cache — prevents redundant API calls for repeated questions
const audioCache = new Map<string, { audioBase64: string; mimeType: string }>();

/**
 * Packages raw linear PCM audio into a standard RIFF/WAVE container.
 * Gemini TTS returns raw PCM (audio/L16;codec=pcm;rate=24000) which standard
 * browser HTML5 <audio> elements cannot decode without a WAV container header.
 */
function pcmToWav(pcmBase64: string, sampleRate = 24000, numChannels = 1): string {
  try {
    const pcmBuffer = Buffer.from(pcmBase64, "base64");
    const bytesPerSample = 2; // 16-bit PCM
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataLength = pcmBuffer.length;
    const wavBuffer = Buffer.alloc(44 + dataLength);

    // RIFF chunk descriptor
    wavBuffer.write("RIFF", 0);
    wavBuffer.writeUInt32LE(36 + dataLength, 4);
    wavBuffer.write("WAVE", 8);

    // "fmt " sub-chunk
    wavBuffer.write("fmt ", 12);
    wavBuffer.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
    wavBuffer.writeUInt16LE(1, 20); // AudioFormat (1 for PCM)
    wavBuffer.writeUInt16LE(numChannels, 22);
    wavBuffer.writeUInt32LE(sampleRate, 24);
    wavBuffer.writeUInt32LE(byteRate, 28);
    wavBuffer.writeUInt16LE(blockAlign, 32);
    wavBuffer.writeUInt16LE(16, 34); // BitsPerSample (16-bit)

    // "data" sub-chunk
    wavBuffer.write("data", 36);
    wavBuffer.writeUInt32LE(dataLength, 40);

    // Copy PCM samples into WAV body
    pcmBuffer.copy(wavBuffer, 44);

    return wavBuffer.toString("base64");
  } catch (err) {
    console.warn("pcmToWav conversion error, returning original base64:", err);
    return pcmBase64;
  }
}

async function tryGeminiTTS(
  text: string,
  voiceName: string,
  apiKey: string,
  modelName: string,
  signal: AbortSignal
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
      signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`Gemini TTS model ${modelName} returned HTTP ${res.status}: ${errText.slice(0, 200)}`);
      return null;
    }

    const data = await res.json();
    const part = data.candidates?.[0]?.content?.parts?.[0];
    const rawAudioBase64 = part?.inlineData?.data;
    const rawMimeType = part?.inlineData?.mimeType || "";

    if (rawAudioBase64) {
      // If audio is raw PCM (e.g. audio/L16;codec=pcm;rate=24000), wrap in WAV header so HTML5 <audio> can decode it
      if (rawMimeType.includes("L16") || rawMimeType.includes("pcm") || !rawMimeType.includes("wav")) {
        const rateMatch = rawMimeType.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
        const wavBase64 = pcmToWav(rawAudioBase64, sampleRate, 1);
        return { audioBase64: wavBase64, mimeType: "audio/wav" };
      }
      return { audioBase64: rawAudioBase64, mimeType: rawMimeType || "audio/wav" };
    }

    return null;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") throw err; // Re-throw timeouts
    console.warn(`Gemini TTS model ${modelName} fetch error:`, err);
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawText = (body.text || "").trim();
    const persona: InterviewerPersona = body.persona || "friendly_lead";
    // voiceId takes priority over persona mapping if sent by client
    const voiceIdOverride: string | undefined = body.voiceId;

    if (!rawText) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const voiceName = voiceIdOverride || PERSONA_VOICE_MAP[persona] || "Charon";

    const cacheKey = `${voiceName}:${rawText}`;

    // Serve from cache if available
    if (audioCache.has(cacheKey)) {
      const cached = audioCache.get(cacheKey)!;
      return NextResponse.json({ audioBase64: cached.audioBase64, mimeType: cached.mimeType, fromCache: true });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json({ fallbackToNeuralWebSpeech: true });
    }

    // Use the raw text directly — Gemini TTS handles prosody naturally from punctuation
    // SSML causes parse errors in some model versions, so we use plain text with
    // strategic punctuation to guide pacing.
    const styledText = rawText;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
      // Try each TTS model in the fallback chain
      for (const modelName of TTS_MODELS) {
        const result = await tryGeminiTTS(styledText, voiceName, apiKey, modelName, controller.signal);
        if (result) {
          clearTimeout(timeoutId);
          // Cache for reuse (questions repeat between retakes)
          if (audioCache.size > 150) {
            // Evict oldest 50 entries to prevent unbounded growth
            const keys = Array.from(audioCache.keys()).slice(0, 50);
            keys.forEach((k) => audioCache.delete(k));
          }
          audioCache.set(cacheKey, result);
          return NextResponse.json({
            audioBase64: result.audioBase64,
            mimeType: result.mimeType,
            voiceName,
            modelUsed: modelName,
            fromCache: false,
          });
        }
      }
    } finally {
      clearTimeout(timeoutId);
    }

    // All Gemini TTS models failed — fall back to browser neural speech
    console.warn(`All Gemini TTS models failed for voice "${voiceName}". Falling back to browser neural voice.`);
    return NextResponse.json({ fallbackToNeuralWebSpeech: true, voiceName });
  } catch (error) {
    console.warn("Gemini TTS API error, falling back to browser neural voice:", error);
    return NextResponse.json({ fallbackToNeuralWebSpeech: true });
  }
}
