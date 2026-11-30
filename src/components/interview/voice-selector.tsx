"use client";

import { useState, useRef, useEffect } from "react";
import { Volume2, ChevronDown, Check, Mic, X } from "lucide-react";
import { interviewAudio } from "@/lib/interview-audio";

export interface GeminiVoice {
  id: string;
  name: string;
  gender: "Male" | "Female";
  character: string;
  description: string;
  bestFor: string;
  previewText: string;
  accent?: string;
  pitch?: "deep" | "medium" | "high";
  pace?: "slow" | "moderate" | "fast";
  tag?: string;
}

export const GEMINI_VOICES: GeminiVoice[] = [
  // ── Deep, authoritative male voices ────────────────────────────────────────
  {
    id: "Orus",
    name: "Orus",
    gender: "Male",
    character: "Calm & Authoritative",
    description: "Steady, measured delivery with a commanding low-register baritone. Never rushed.",
    bestFor: "FAANG / Senior interviews",
    previewText: "Tell me about a time you led a complex technical project from inception to production.",
    accent: "American",
    pitch: "deep",
    pace: "slow",
    tag: "Recommended",
  },
  {
    id: "Charon",
    name: "Charon",
    gender: "Male",
    character: "Warm & Professional",
    description: "Grounded, conversational baritone. Feels like a senior engineer you actually want to work with.",
    bestFor: "Friendly lead / mid-level interviews",
    previewText: "Walk me through how you approach debugging a production issue under pressure.",
    accent: "American",
    pitch: "deep",
    pace: "moderate",
    tag: "Popular",
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    gender: "Male",
    character: "Energetic & Direct",
    description: "Fast-paced, confident, and enthusiastic. Pushes you to think on your feet.",
    bestFor: "Startup / fast-paced culture interviews",
    previewText: "We move fast here. How do you ship features quickly without sacrificing quality?",
    accent: "American",
    pitch: "medium",
    pace: "fast",
  },
  {
    id: "Alnilam",
    name: "Alnilam",
    gender: "Male",
    character: "Confident & Assertive",
    description: "Crisp enunciation, confident delivery. The kind of interviewer who keeps you on your toes.",
    bestFor: "Behavioral / leadership interviews",
    previewText: "Describe a difficult team conflict and how you resolved it.",
    accent: "American",
    pitch: "medium",
    pace: "moderate",
  },
  {
    id: "Iapetus",
    name: "Iapetus",
    gender: "Male",
    character: "Clear & Measured",
    description: "Precise, unhurried speech. Every question is carefully articulated with academic clarity.",
    bestFor: "Mentoring / entry-level / academic interviews",
    previewText: "Can you explain the difference between a process and a thread in your own words?",
    accent: "British",
    pitch: "medium",
    pace: "slow",
  },
  {
    id: "Umbriel",
    name: "Umbriel",
    gender: "Male",
    character: "Relaxed & Easy-going",
    description: "Laid-back baritone with natural warmth. Makes the interview feel like a casual tech conversation.",
    bestFor: "Culture fit / startup interviews",
    previewText: "What does your ideal engineering team look and feel like day to day?",
    accent: "American",
    pitch: "deep",
    pace: "slow",
  },
  {
    id: "Algieba",
    name: "Algieba",
    gender: "Male",
    character: "Smooth & Flowing",
    description: "Rich, velvety delivery with natural rhythm and thoughtful pauses between ideas.",
    bestFor: "System design / deep-dive interviews",
    previewText: "How would you design a globally distributed data store that handles millions of writes per second?",
    accent: "American",
    pitch: "deep",
    pace: "moderate",
  },
  {
    id: "Schedar",
    name: "Schedar",
    gender: "Male",
    character: "Even & Steady",
    description: "Composed, neutral delivery that puts all focus on the question — no distractions.",
    bestFor: "Formal / enterprise interviews",
    previewText: "What methodologies do you use to ensure code quality across a large engineering team?",
    accent: "American",
    pitch: "medium",
    pace: "moderate",
  },
  {
    id: "Rasalgethi",
    name: "Rasalgethi",
    gender: "Male",
    character: "Informative & Articulate",
    description: "Professional narrator quality — precise, polished, and listener-friendly.",
    bestFor: "Technical deep-dive / architecture interviews",
    previewText: "Explain the CAP theorem and a scenario where you had to choose between consistency and availability.",
    accent: "American",
    pitch: "medium",
    pace: "moderate",
  },
  {
    id: "Algenib",
    name: "Algenib",
    gender: "Male",
    character: "Gravelly & Textured",
    description: "Distinctive low, textured voice with natural grit. Memorable and commanding.",
    bestFor: "Senior / executive-level interviews",
    previewText: "What would you do differently if you were leading this team from day one?",
    accent: "American",
    pitch: "deep",
    pace: "slow",
  },
  // ── Female voices ─────────────────────────────────────────────────────────
  {
    id: "Aoede",
    name: "Aoede",
    gender: "Female",
    character: "Sophisticated & Precise",
    description: "Sharp, authoritative female voice. Expects excellence and probes every answer.",
    bestFor: "Senior / FAANG bar-raiser interviews",
    previewText: "Let's dig deeper. Why did you choose that architecture over alternatives?",
    accent: "American",
    pitch: "medium",
    pace: "moderate",
  },
  {
    id: "Kore",
    name: "Kore",
    gender: "Female",
    character: "Empathetic & Clear",
    description: "Warm, encouraging delivery — makes you feel supported while still probing technically.",
    bestFor: "Mentoring / supportive culture interviews",
    previewText: "I love that approach. Can you tell me more about what you learned from that challenge?",
    accent: "American",
    pitch: "medium",
    pace: "slow",
  },
  {
    id: "Leda",
    name: "Leda",
    gender: "Female",
    character: "Natural & Conversational",
    description: "Effortlessly natural, like a senior colleague having a real conversation.",
    bestFor: "Friendly / mid-level interviews",
    previewText: "So tell me — what got you into software engineering in the first place?",
    accent: "American",
    pitch: "high",
    pace: "moderate",
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    gender: "Female",
    character: "Bright & Energetic",
    description: "Upbeat, engaging, and quick-witted. Keeps the energy high throughout the interview.",
    bestFor: "Startup / culture interviews",
    previewText: "We're a fast-moving team — can you give me an example of when you had to pivot quickly?",
    accent: "American",
    pitch: "high",
    pace: "fast",
  },
];

interface VoiceSelectorProps {
  selectedVoiceId: string;
  onChange: (voiceId: string) => void;
  compact?: boolean; // slim version for the live interview header
}

export function VoiceSelector({ selectedVoiceId, onChange, compact = false }: VoiceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<"All" | "Male" | "Female">("All");
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedVoice = GEMINI_VOICES.find((v) => v.id === selectedVoiceId) || GEMINI_VOICES[0];

  // Subscribe to audio state so previewingId clears automatically when playback ends
  useEffect(() => {
    const unsub = interviewAudio.subscribe(() => {
      const audioState = interviewAudio.getState();
      if (!audioState.isSpeaking && !audioState.isLoading) {
        setPreviewingId(null);
      }
    });
    return unsub;
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredVoices = GEMINI_VOICES.filter(
    (v) => filter === "All" || v.gender === filter
  );

  const handlePreview = (voice: GeminiVoice, e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewingId === voice.id) {
      interviewAudio.stop();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(voice.id);
    interviewAudio.speakWithVoice(voice.previewText, voice.id);
  };

  const getPitchIcon = (pitch?: string) => {
    switch (pitch) {
      case "deep": return "▼▼";
      case "medium": return "▼";
      case "high": return "▲";
      default: return "▼";
    }
  };

  const getPaceColor = (pace?: string) => {
    switch (pace) {
      case "slow": return "text-blue-400";
      case "fast": return "text-amber-400";
      default: return "text-emerald-400";
    }
  };

  if (compact) {
    return (
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-all cursor-pointer shadow-sm"
          title="Choose Interviewer Voice"
        >
          <Volume2 className="h-3.5 w-3.5 text-blue-400" />
          <span className="font-bold text-white">{selectedVoice.name}</span>
          <span className="text-slate-500 hidden sm:inline">·</span>
          <span className="text-slate-400 hidden sm:inline text-[11px]">{selectedVoice.character}</span>
          <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="absolute right-0 top-full mt-2 w-[340px] sm:w-[400px] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/80 z-50 overflow-hidden">
            <VoiceList
              voices={GEMINI_VOICES}
              selectedVoiceId={selectedVoiceId}
              previewingId={previewingId}
              onSelect={(id) => { onChange(id); setIsOpen(false); }}
              onPreview={handlePreview}
              filter={filter}
              setFilter={setFilter}
              filteredVoices={filteredVoices}
              getPitchIcon={getPitchIcon}
              getPaceColor={getPaceColor}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button */}
      <div
        className={`w-full flex items-center justify-between gap-3 pr-4 rounded-2xl border transition-all ${
          isOpen
            ? "bg-blue-950/40 border-blue-500/60 ring-1 ring-blue-500/30"
            : "bg-slate-950/80 border-slate-700 hover:border-slate-600 hover:bg-slate-900"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          className="flex flex-1 items-center gap-3 min-w-0 pl-4 py-3.5 cursor-pointer text-left"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-900 to-indigo-900 border border-blue-700/50 flex items-center justify-center shrink-0">
            <Volume2 className="h-4 w-4 text-blue-300" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{selectedVoice.name}</span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${
                selectedVoice.gender === "Male"
                  ? "bg-blue-500/10 text-blue-300 border-blue-500/20"
                  : "bg-pink-500/10 text-pink-300 border-pink-500/20"
              }`}>
                {selectedVoice.gender}
              </span>
              {selectedVoice.tag && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                  {selectedVoice.tag}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate">{selectedVoice.character} · {selectedVoice.accent}</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => handlePreview(selectedVoice, e)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              previewingId === selectedVoice.id
                ? "bg-blue-500/20 text-blue-300"
                : "text-slate-500 hover:text-blue-400 hover:bg-slate-800"
            }`}
            title="Preview this voice"
          >
            {previewingId === selectedVoice.id ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
          </button>
          <button type="button" onClick={() => setIsOpen(!isOpen)} aria-label="Show voices" className="cursor-pointer">
            <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl shadow-black/70 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <VoiceList
            voices={GEMINI_VOICES}
            selectedVoiceId={selectedVoiceId}
            previewingId={previewingId}
            onSelect={(id) => { onChange(id); setIsOpen(false); }}
            onPreview={handlePreview}
            filter={filter}
            setFilter={setFilter}
            filteredVoices={filteredVoices}
            getPitchIcon={getPitchIcon}
            getPaceColor={getPaceColor}
          />
        </div>
      )}
    </div>
  );
}

interface VoiceListProps {
  voices: GeminiVoice[];
  selectedVoiceId: string;
  previewingId: string | null;
  onSelect: (id: string) => void;
  onPreview: (voice: GeminiVoice, e: React.MouseEvent) => void;
  filter: "All" | "Male" | "Female";
  setFilter: (f: "All" | "Male" | "Female") => void;
  filteredVoices: GeminiVoice[];
  getPitchIcon: (pitch?: string) => string;
  getPaceColor: (pace?: string) => string;
}

function VoiceList({
  selectedVoiceId,
  previewingId,
  onSelect,
  onPreview,
  filter,
  setFilter,
  filteredVoices,
  getPitchIcon,
  getPaceColor,
}: VoiceListProps) {
  return (
    <>
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-800">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-blue-400" />
            Choose AI Voice
          </span>
          <span className="text-[10px] text-slate-500 font-mono">Powered by Gemini TTS</span>
        </div>

        {/* Gender Filter Tabs */}
        <div className="flex gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
          {(["All", "Male", "Female"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filter === f
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {f === "Male" ? "♂ Male" : f === "Female" ? "♀ Female" : "All"}
            </button>
          ))}
        </div>
      </div>

      {/* Voice List */}
      <div className="overflow-y-auto max-h-[420px] p-2 space-y-1">
        {filteredVoices.map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          const isPreviewing = previewingId === voice.id;

          return (
            <div
              key={voice.id}
              onClick={() => onSelect(voice.id)}
              className={`group flex items-start gap-3 p-3 rounded-2xl cursor-pointer transition-all ${
                isSelected
                  ? "bg-blue-950/50 border border-blue-500/40 shadow-sm shadow-blue-500/10"
                  : "hover:bg-slate-800/60 border border-transparent"
              }`}
            >
              {/* Left: Voice Icon + Gender */}
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-lg font-black border ${
                voice.gender === "Male"
                  ? "bg-blue-950/60 border-blue-700/40 text-blue-200"
                  : "bg-pink-950/60 border-pink-700/40 text-pink-200"
              }`}>
                {voice.gender === "Male" ? "♂" : "♀"}
              </div>

              {/* Middle: Voice Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white">{voice.name}</span>
                  {voice.tag && (
                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 uppercase tracking-wide">
                      {voice.tag}
                    </span>
                  )}
                  <span className={`text-[10px] font-bold ${voice.gender === "Male" ? "text-blue-400" : "text-pink-400"}`}>
                    {voice.character}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
                  {voice.description}
                </p>

                {/* Meta tags */}
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {voice.accent && (
                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded-md">
                      🌐 {voice.accent}
                    </span>
                  )}
                  <span className={`text-[10px] font-semibold ${getPaceColor(voice.pace)} bg-slate-800 px-1.5 py-0.5 rounded-md`}>
                    ⚡ {voice.pace}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded-md">
                    {getPitchIcon(voice.pitch)} {voice.pitch}
                  </span>
                  <span className="text-[10px] font-semibold text-indigo-300/80 bg-indigo-950/30 px-1.5 py-0.5 rounded-md border border-indigo-800/30 max-w-[140px] truncate">
                    {voice.bestFor}
                  </span>
                </div>
              </div>

              {/* Right: Selected check + Preview button */}
              <div className="flex items-center gap-1.5 shrink-0 self-start pt-0.5">
                <button
                  onClick={(e) => onPreview(voice, e)}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    isPreviewing
                      ? "bg-blue-500/25 text-blue-300 animate-pulse"
                      : "text-slate-600 hover:text-blue-400 hover:bg-slate-700 group-hover:text-slate-400"
                  }`}
                  title={isPreviewing ? "Stop preview" : "Preview voice"}
                >
                  {isPreviewing ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                </button>

                {isSelected && (
                  <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center">
                    <Check className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer hint */}
      <div className="px-4 py-3 border-t border-slate-800 flex items-center gap-2">
        <Mic className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        <p className="text-[10px] text-slate-500 leading-snug">
          Click <span className="text-slate-400 font-semibold">🎤 preview</span> to hear the voice before starting your interview.
        </p>
      </div>
    </>
  );
}
