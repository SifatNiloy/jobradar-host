export interface OllamaGenerateOptions {
  prompt: string;
  system?: string;
  model?: string;
  format?: "json" | "";
  timeoutMs?: number;
}

const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/$/, "");
const CONFIGURED_MODEL = process.env.OLLAMA_MODEL;

let preferredModelCache: string | null = null;

export async function getActiveOllamaModel(): Promise<string> {
  if (CONFIGURED_MODEL) return CONFIGURED_MODEL;
  if (preferredModelCache) return preferredModelCache;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      const models: string[] = (data.models || []).map((m: any) => m.name || m.model || "");
      if (models.some((m) => m.includes("qwen2.5:7b-instruct-q4_k_m"))) {
        preferredModelCache = "qwen2.5:7b-instruct-q4_k_m";
      } else if (models.some((m) => m.includes("llama3.1"))) {
        preferredModelCache = models.find((m) => m.includes("llama3.1")) || "llama3.1:8b";
      } else if (models.some((m) => m.includes("qwen2.5"))) {
        preferredModelCache = models.find((m) => m.includes("qwen2.5")) || "qwen2.5:7b-instruct-q4_k_m";
      } else if (models.length > 0) {
        preferredModelCache = models[0];
      }
    }
  } catch {}
  if (!preferredModelCache) {
    preferredModelCache = "qwen2.5:7b-instruct-q4_k_m";
  }
  return preferredModelCache;
}

export async function generateWithOllama(options: OllamaGenerateOptions): Promise<string | null> {
  const defaultModel = await getActiveOllamaModel();
  const model = options.model || defaultModel;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || 25000);

  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt: options.prompt,
        system: options.system,
        stream: false,
        format: options.format || undefined,
        options: {
          temperature: 0.2,
          num_predict: 600
        }
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      console.warn(`Ollama error HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    return data.response || null;
  } catch (err: any) {
    clearTimeout(timeoutId);
    console.warn("Ollama query notice (using local matcher fallback if offline):", err.message);
    return null;
  }
}

export async function isOllamaAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}
