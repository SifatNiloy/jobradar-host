/**
 * Singleton Audio & Speech Manager for Live Mock Interviews.
 * Guarantees that AT MOST ONE audio stream / voice can play at any time.
 * Prevents multiple voices, overlapping speech, and race conditions across component mounts.
 * Includes client-side preloading and caching for 0ms latency voice playback.
 */

export interface AudioPlayerState {
  isSpeaking: boolean;
  isLoading: boolean;
  sourceType: "gemini_neural" | "browser_natural";
  isMuted: boolean;
  voiceName?: string; // e.g. "Orus", "Charon" — the voice being used
}

interface CachedAudioItem {
  audioBase64: string;
  mimeType: string;
  voiceName: string;
  blobUrl?: string;
}

class InterviewAudioManager {
  private currentAudio: HTMLAudioElement | null = null;
  private currentRequestId: number = 0;
  private isMuted: boolean = false;
  private selectedVoiceId: string | null = null; // Global voice override
  private listeners: Set<() => void> = new Set();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private clientCache: Map<string, CachedAudioItem> = new Map();
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private state: AudioPlayerState = {
    isSpeaking: false,
    isLoading: false,
    sourceType: "gemini_neural",
    isMuted: false,
  };

  constructor() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      this.initVoices();
    }
  }

  private initVoices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      try {
        const v = window.speechSynthesis.getVoices();
        if (v && v.length > 0) {
          this.cachedVoices = v;
        }
      } catch {}
    };
    loadVoices();
    try {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    } catch {}
  }

  private normalizeText(text: string): string {
    return (text || "")
      .trim()
      .toLowerCase()
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s+/g, " ");
  }

  private getCacheKey(text: string, personaKey?: string, voiceId?: string | null): string {
    const norm = this.normalizeText(text);
    return `${norm}::${personaKey || "any"}::${voiceId || "default"}`;
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): AudioPlayerState {
    return { ...this.state, isMuted: this.isMuted };
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.state.isMuted = muted;
    if (muted) {
      this.stop();
    } else {
      this.notify();
    }
  }

  public setVoice(voiceId: string | null) {
    this.selectedVoiceId = voiceId;
  }

  public getVoiceId(): string | null {
    return this.selectedVoiceId;
  }

  /**
   * Preloads synthesized audio into memory before the candidate reaches the question.
   * When the question renders, playback starts immediately with 0ms delay.
   */
  public preloadAudio(
    textOrTexts: string | string[],
    personaKey: string,
    audioBase64: string,
    mimeType: string = "audio/wav",
    voiceName?: string
  ): void {
    if (!textOrTexts || !audioBase64) return;

    try {
      let blobUrl: string | undefined = undefined;
      if (typeof window !== "undefined" && typeof atob === "function") {
        try {
          const binary = atob(audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mimeType });
          blobUrl = URL.createObjectURL(blob);
        } catch {}
      }

      const item: CachedAudioItem = {
        audioBase64,
        mimeType,
        voiceName: voiceName || "Gemini Neural",
        blobUrl,
      };

      // LRU management: maintain max 60 audio items in client memory
      if (this.clientCache.size > 60) {
        const oldestKeys = Array.from(this.clientCache.keys()).slice(0, 20);
        oldestKeys.forEach((k) => {
          const old = this.clientCache.get(k);
          if (old?.blobUrl && typeof window !== "undefined") {
            try { URL.revokeObjectURL(old.blobUrl); } catch {}
          }
          this.clientCache.delete(k);
        });
      }

      const texts = Array.isArray(textOrTexts) ? textOrTexts : [textOrTexts];
      const effectiveVoiceId = this.selectedVoiceId;

      texts.forEach((txt) => {
        if (!txt || !txt.trim()) return;
        this.clientCache.set(this.getCacheKey(txt, personaKey, effectiveVoiceId), item);
        this.clientCache.set(this.getCacheKey(txt, personaKey, null), item);
        this.clientCache.set(this.getCacheKey(txt, "any", null), item);
      });
    } catch (err) {
      console.warn("preloadAudio error:", err);
    }
  }

  public hasPreloadedAudio(text: string, personaKey?: string, voiceId?: string | null): boolean {
    const effectiveVoiceId = voiceId || this.selectedVoiceId;
    return (
      this.clientCache.has(this.getCacheKey(text, personaKey, effectiveVoiceId)) ||
      this.clientCache.has(this.getCacheKey(text, personaKey, null)) ||
      this.clientCache.has(this.getCacheKey(text, "any", null))
    );
  }

  private getCachedAudio(text: string, personaKey?: string, voiceId?: string | null): CachedAudioItem | undefined {
    const effectiveVoiceId = voiceId || this.selectedVoiceId;
    return (
      this.clientCache.get(this.getCacheKey(text, personaKey, effectiveVoiceId)) ||
      this.clientCache.get(this.getCacheKey(text, personaKey, null)) ||
      this.clientCache.get(this.getCacheKey(text, "any", null))
    );
  }

  /** Preview a specific voice by ID (used by VoiceSelector) */
  public speakWithVoice(text: string, voiceId: string): void {
    this.speak(text, "friendly_lead", voiceId);
  }

  public stop() {
    // Cancel any pending debounced speak
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    this.currentRequestId++;

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.onplay = null;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.src = "";
      } catch {}
      this.currentAudio = null;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    this.state.isSpeaking = false;
    this.state.isLoading = false;
    this.notify();
  }

  public speak(text: string, personaKey: string, overrideVoiceId?: string): void {
    // Cancel any previously debounced speak invocation (handles React StrictMode double-mount)
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    // Stop current playback immediately
    this.stop();

    if (this.isMuted || !text || !text.trim()) {
      return;
    }

    // Capture the request ID AFTER stop() incremented it
    const reqId = this.currentRequestId;
    const isCached = this.hasPreloadedAudio(text, personaKey, overrideVoiceId);

    // If cached, use a tiny 30ms debounce just to collapse React StrictMode mount/remount.
    // Otherwise, 75ms debounce.
    const debounceMs = isCached ? 30 : 75;

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      // If a newer request came in during the debounce window, bail out
      if (reqId !== this.currentRequestId) return;
      this._doSpeak(text, personaKey, reqId, overrideVoiceId);
    }, debounceMs);
  }

  private async _doSpeak(text: string, personaKey: string, reqId: number, overrideVoiceId?: string): Promise<void> {
    if (this.isMuted || !text || !text.trim()) {
      return;
    }

    // Double-check the request is still the latest
    if (reqId !== this.currentRequestId) return;

    const effectiveVoiceId = overrideVoiceId || this.selectedVoiceId;
    const cached = this.getCachedAudio(text, personaKey, effectiveVoiceId);

    // ── FAST PATH: PLAY PRELOADED / CACHED AUDIO IMMEDIATELY (0ms Delay) ─────
    if (cached) {
      try {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          try { window.speechSynthesis.cancel(); } catch {}
        }

        const audioSrc = cached.blobUrl || `data:${cached.mimeType || "audio/wav"};base64,${cached.audioBase64}`;
        const audio = new Audio(audioSrc);
        this.currentAudio = audio;

        audio.onplay = () => {
          if (reqId !== this.currentRequestId || this.isMuted) {
            audio.pause();
            audio.src = "";
            return;
          }
          this.state.isLoading = false;
          this.state.isSpeaking = true;
          this.state.sourceType = "gemini_neural";
          this.state.voiceName = cached.voiceName || "Gemini Neural";
          this.notify();
        };

        audio.onended = () => {
          if (reqId === this.currentRequestId) {
            this.state.isSpeaking = false;
            this.notify();
          }
        };

        audio.onerror = () => {
          if (reqId === this.currentRequestId && !this.isMuted) {
            this.fallbackBrowserSpeech(text, reqId, personaKey);
          }
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            if (reqId === this.currentRequestId && !this.isMuted) {
              this.fallbackBrowserSpeech(text, reqId, personaKey);
            }
          });
        }
        return;
      } catch (err) {
        console.warn("Cached audio playback error, falling back:", err);
      }
    }

    // ── COLD PATH: FETCH AUDIO WITH FAST 3.5s TIMEOUT ────────────────────────
    this.state.isLoading = true;
    this.notify();

    // Fast AbortController: Do not keep candidate waiting indefinitely on synthesis!
    const controller = new AbortController();
    const abortTimeout = setTimeout(() => controller.abort(), 3800);

    try {
      const res = await fetch("/api/interview/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          persona: personaKey,
          ...(effectiveVoiceId ? { voiceId: effectiveVoiceId } : {}),
        }),
        signal: controller.signal,
      });

      clearTimeout(abortTimeout);

      // Discard if invalidated while fetching
      if (reqId !== this.currentRequestId || this.isMuted) return;

      if (res.ok) {
        const data = await res.json();
        if (reqId !== this.currentRequestId || this.isMuted) return;

        if (data.audioBase64) {
          // Preload into cache so replaying is instant
          this.preloadAudio(text, personaKey, data.audioBase64, data.mimeType, data.voiceName);

          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            try { window.speechSynthesis.cancel(); } catch {}
          }

          const audioSrc = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
          const audio = new Audio(audioSrc);
          this.currentAudio = audio;

          audio.onplay = () => {
            if (reqId !== this.currentRequestId || this.isMuted) {
              audio.pause();
              audio.src = "";
              return;
            }
            this.state.isLoading = false;
            this.state.isSpeaking = true;
            this.state.sourceType = "gemini_neural";
            this.state.voiceName = data.voiceName || "Gemini Neural";
            this.notify();
          };

          audio.onended = () => {
            if (reqId === this.currentRequestId) {
              this.state.isSpeaking = false;
              this.notify();
            }
          };

          audio.onerror = () => {
            if (reqId === this.currentRequestId && !this.isMuted) {
              this.fallbackBrowserSpeech(text, reqId, personaKey);
            }
          };

          const playPromise = audio.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => {
              if (reqId === this.currentRequestId && !this.isMuted) {
                this.fallbackBrowserSpeech(text, reqId, personaKey);
              }
            });
          }
          return;
        }
      }

      // If Gemini TTS didn't produce audio, fallback gracefully to browser speech
      this.fallbackBrowserSpeech(text, reqId, personaKey);
    } catch {
      clearTimeout(abortTimeout);
      if (reqId === this.currentRequestId && !this.isMuted) {
        this.fallbackBrowserSpeech(text, reqId, personaKey);
      }
    }
  }

  private fallbackBrowserSpeech(text: string, reqId: number, personaKey: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.state.isLoading = false;
      this.state.isSpeaking = false;
      this.notify();
      return;
    }

    if (reqId !== this.currentRequestId || this.isMuted) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);

    // Slightly slower, deeper cadence for a professional interviewer feel
    utterance.rate = 0.90;
    utterance.pitch = personaKey === "faang_bar_raiser" ? 0.85
      : personaKey === "startup_cto" ? 0.92
      : personaKey === "supportive_mentor" ? 0.88
      : 0.88; // friendly_lead — warm, lower pitch

    const voices = this.cachedVoices.length > 0 ? this.cachedVoices : window.speechSynthesis.getVoices();

    // Priority order: prefer deep, neural, male English voices
    const preferredMaleVoice =
      // Windows Neural voices (most human-like)
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Guy") && v.name.includes("Online")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Davis") && v.name.includes("Online")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Ryan") && v.name.includes("Online")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Christopher") && v.name.includes("Online")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Eric") && v.name.includes("Online")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Brian") && v.name.includes("Online")) ||
      // macOS / iOS neural male voices
      voices.find((v) => v.lang.startsWith("en") && v.name === "Evan") ||
      voices.find((v) => v.lang.startsWith("en") && v.name === "Tom") ||
      voices.find((v) => v.lang.startsWith("en") && v.name === "Daniel") ||
      voices.find((v) => v.lang.startsWith("en") && v.name === "Alex") ||
      // Google Chrome male voices
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Google") && v.name.toLowerCase().includes("male")) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.includes("Google US English")) ||
      // Any neural/natural English voice
      voices.find((v) => v.lang.startsWith("en") && (v.name.includes("Natural") || v.name.includes("Neural"))) ||
      // Fallback: any en-US voice
      voices.find((v) => v.lang === "en-US") ||
      voices.find((v) => v.lang.startsWith("en"));

    if (preferredMaleVoice) {
      utterance.voice = preferredMaleVoice;
    }

    utterance.onstart = () => {
      if (reqId !== this.currentRequestId || this.isMuted) {
        window.speechSynthesis.cancel();
        return;
      }
      this.state.isLoading = false;
      this.state.isSpeaking = true;
      this.state.sourceType = "browser_natural";
      this.notify();
    };

    utterance.onend = () => {
      if (reqId === this.currentRequestId) {
        this.state.isSpeaking = false;
        this.notify();
      }
    };

    utterance.onerror = () => {
      if (reqId === this.currentRequestId) {
        this.state.isLoading = false;
        this.state.isSpeaking = false;
        this.notify();
      }
    };

    window.speechSynthesis.speak(utterance);
  }
}

export const interviewAudio = new InterviewAudioManager();
