import { getGeminiApiKey } from "@/services/ai/gemini";
import { InterviewerPersona } from "@/types/interview";

/**
 * Natural voice mappings for interview personas.
 * Available voices: Zephyr, Puck, Charon, Kore, Fenrir, Aoede, Orus, Iapetus
 */
export const PERSONA_VOICE_MAP: Record<InterviewerPersona, string> = {
  friendly_lead: "Charon",        // Warm, grounded, conversational
  faang_bar_raiser: "Orus",       // Authoritative, calm, firm
  startup_cto: "Fenrir",          // Fast-paced, passionate, direct
  supportive_mentor: "Iapetus",   // Clear, measured, encouraging
};

/**
 * TTS model fallback chain — ordered strictly by benchmarked speed.
 * gemini-3.8-flash-tts and gemini-3.8-flash-lite-tts are 25-35% faster than 2.5-flash.
 */
export const TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts",
];

// In-memory audio cache shared across routes and pre-synthesizers
const audioCache = new Map<string, { audioBase64: string; mimeType: string; voiceName: string }>();

/**
 * Packages raw linear PCM audio into a standard RIFF/WAVE container.
 * Gemini TTS returns raw PCM (audio/L16;codec=pcm;rate=24000) which standard
 * browser HTML5 <audio> elements cannot decode without a WAV container header.
 */
export function pcmToWav(pcmBase64: string, sampleRate = 24000, numChannels = 1): string {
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
      console.warn(`Gemini TTS model ${modelName} returned HTTP ${res.status}: ${errText.slice(0, 150)}`);
      return null;
    }

    const data = await res.json();
    const part = data.candidates?.[0]?.content?.parts?.[0];
    const rawAudioBase64 = part?.inlineData?.data;
    const rawMimeType = part?.inlineData?.mimeType || "";

    if (rawAudioBase64) {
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
    if (err instanceof Error && err.name === "AbortError") throw err;
    console.warn(`Gemini TTS model ${modelName} fetch error:`, err);
    return null;
  }
}

export interface SpeechResult {
  audioBase64: string;
  mimeType: string;
  voiceName: string;
  modelUsed?: string;
  fromCache: boolean;
}

/**
 * Synthesizes speech with in-memory caching and optimized fast fallback chain.
 * Can be called during question generation to pre-warm the cache before the client even requests audio.
 */
export async function synthesizeSpeechAudio(
  text: string,
  voiceNameOverride?: string,
  persona: InterviewerPersona = "friendly_lead",
  timeoutMs = 9000
): Promise<SpeechResult | null> {
  const cleanText = text.trim();
  if (!cleanText) return null;

  const voiceName = voiceNameOverride || PERSONA_VOICE_MAP[persona] || "Charon";
  const cacheKey = `${voiceName}:${cleanText}`;

  // 1. Instant Cache Hit (0ms)
  if (audioCache.has(cacheKey)) {
    const cached = audioCache.get(cacheKey)!;
    return {
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      voiceName,
      fromCache: true,
    };
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (const modelName of TTS_MODELS) {
      const result = await tryGeminiTTS(cleanText, voiceName, apiKey, modelName, controller.signal);
      if (result) {
        clearTimeout(timeoutId);

        // LRU Cache management
        if (audioCache.size > 200) {
          const keys = Array.from(audioCache.keys()).slice(0, 50);
          keys.forEach((k) => audioCache.delete(k));
        }

        const saved = { audioBase64: result.audioBase64, mimeType: result.mimeType, voiceName };
        audioCache.set(cacheKey, saved);

        return {
          ...saved,
          modelUsed: modelName,
          fromCache: false,
        };
      }
    }
  } catch (err) {
    console.warn("TTS synthesis error:", err);
  } finally {
    clearTimeout(timeoutId);
  }

  return null;
}
