import { checkGeminiStatus, getLastWorkingGeminiModel, isGeminiAvailable } from "./gemini";
import { getActiveOllamaModel, isOllamaAvailable } from "./ollama";

export interface AIStatusInfo {
  provider: "gemini" | "ollama" | "heuristic";
  providerName: string;
  model: string;
  displayName: string;
  badgeText: string;
  isLocal: boolean;
  status: "online" | "fallback" | "offline";
  description: string;
  checkedAt: string;
}

export async function getAIStatus(): Promise<AIStatusInfo> {
  const preferredProvider = process.env.AI_PROVIDER?.toLowerCase().trim();

  // If user explicitly configured Ollama preference
  if (preferredProvider === "ollama") {
    const ollamaOnline = await isOllamaAvailable();
    if (ollamaOnline) {
      const model = await getActiveOllamaModel();
      return {
        provider: "ollama",
        providerName: "Local AI Model",
        model,
        displayName: model,
        badgeText: `${model} (Ollama)`,
        isLocal: true,
        status: "online",
        description: "Local AI • Running on localhost:11434",
        checkedAt: new Date().toISOString()
      };
    }
  }

  // 1. Check Google AI Studio (Gemini)
  if (isGeminiAvailable()) {
    const gemini = await checkGeminiStatus();
    if (gemini.available) {
      const model = gemini.model || getLastWorkingGeminiModel();
      return {
        provider: "gemini",
        providerName: "Google AI Studio",
        model,
        displayName: model,
        badgeText: `${model} (Gemini)`,
        isLocal: false,
        status: "online",
        description: "Cloud AI • Google AI Studio",
        checkedAt: new Date().toISOString()
      };
    }
  }

  // 2. Check Local Ollama fallback
  const ollamaOnline = await isOllamaAvailable();
  if (ollamaOnline) {
    const model = await getActiveOllamaModel();
    return {
      provider: "ollama",
      providerName: "Local AI Model",
      model,
      displayName: model,
      badgeText: `${model} (Ollama)`,
      isLocal: true,
      status: "online",
      description: "Local AI • Running on localhost:11434",
      checkedAt: new Date().toISOString()
    };
  }

  // 3. Fallback to offline rule-based scoring engine
  return {
    provider: "heuristic",
    providerName: "Rule-Based Matcher",
    model: "deterministic-6-factor",
    displayName: "Offline Heuristic Engine",
    badgeText: "Rule-Based (Offline)",
    isLocal: true,
    status: "fallback",
    description: "Gemini & Ollama offline • Using deterministic 6-factor matching",
    checkedAt: new Date().toISOString()
  };
}
