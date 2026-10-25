"use client";

import { useState, useEffect, useRef } from "react";
import { InterviewerPersona, INTERVIEWER_PERSONAS, InterviewQuestion, WrapUpDialogue } from "@/types/interview";
import { Volume2, VolumeX, Sparkles, MessageSquare, Lightbulb, Loader2, HelpCircle } from "lucide-react";

interface InterviewerAvatarProps {
  personaKey: InterviewerPersona;
  question: InterviewQuestion;
  currentIndex: number;
  totalQuestions: number;
  activeClarification?: {
    interviewerReply: string;
    updatedQuestion: string;
  };
  wrapUpDialogues?: WrapUpDialogue[];
  onFinishWrapUp?: () => void;
}

export function InterviewerAvatar({
  personaKey,
  question,
  currentIndex,
  totalQuestions,
  activeClarification,
  wrapUpDialogues,
  onFinishWrapUp,
}: InterviewerAvatarProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioSourceType, setAudioSourceType] = useState<"gemini_neural" | "browser_natural">("gemini_neural");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const persona = INTERVIEWER_PERSONAS[personaKey] || INTERVIEWER_PERSONAS.friendly_lead;

  // The text to speak out loud
  const currentSpokenText = activeClarification
    ? `${activeClarification.interviewerReply} ${activeClarification.updatedQuestion}`
    : question.questionText;

  // Function to speak via browser's best available Natural Neural Voice
  const speakWithNaturalBrowserVoice = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);

    // Natural human speech configuration:
    utterance.rate = 0.95; // Slightly measured rate to sound composed
    utterance.pitch =
      personaKey === "faang_bar_raiser" ? 1.02 :
      personaKey === "startup_cto" ? 0.98 :
      personaKey === "supportive_mentor" ? 1.04 : 0.96;

    const voices = window.speechSynthesis.getVoices();

    // Prefer ultra-realistic "Online (Natural)", "Natural", or "Google" neural voices
    const preferredVoice =
      voices.find((v) => v.lang.startsWith("en") && (v.name.includes("Online (Natural)") || v.name.includes("Jenny") || v.name.includes("Aria") || v.name.includes("Christopher"))) ||
      voices.find((v) => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Neural"))) ||
      voices.find((v) => v.lang.startsWith("en-US")) ||
      voices.find((v) => v.lang.startsWith("en"));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setAudioSourceType("browser_natural");
    };
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // Play studio neural audio from Gemini TTS API
  const playStudioSpeech = async (textToPlay: string) => {
    try {
      setIsLoadingAudio(true);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      const res = await fetch("/api/interview/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToPlay,
          persona: personaKey,
        }),
      });

      if (!res.ok) {
        setIsLoadingAudio(false);
        speakWithNaturalBrowserVoice(textToPlay);
        return;
      }

      const data = await res.json();

      if (data.audioBase64) {
        const audioSrc = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audioRef.current = audio;

        audio.onplay = () => {
          setIsSpeaking(true);
          setIsLoadingAudio(false);
          setAudioSourceType("gemini_neural");
        };
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => {
          setIsSpeaking(false);
          setIsLoadingAudio(false);
          speakWithNaturalBrowserVoice(textToPlay);
        };

        await audio.play();
      } else {
        setIsLoadingAudio(false);
        speakWithNaturalBrowserVoice(textToPlay);
      }
    } catch {
      setIsLoadingAudio(false);
      speakWithNaturalBrowserVoice(textToPlay);
    }
  };

  // Auto-play when question or clarification updates
  useEffect(() => {
    playStudioSpeech(currentSpokenText);

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    };
  }, [question.id, activeClarification?.interviewerReply, personaKey]);

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    } else {
      playStudioSpeech(currentSpokenText);
    }
  };

  const progressPercent = Math.round((currentIndex / totalQuestions) * 100);

  return (
    <div className="space-y-4">
      {/* Top Phase & Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
            Question {currentIndex} of {totalQuestions}
          </span>
          <span className="text-xs font-medium text-slate-400 capitalize">
            {question.phaseLabel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-32 h-2 rounded-full bg-slate-800 overflow-hidden hidden sm:block">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-xs font-mono text-slate-400">{progressPercent}% Completed</span>
        </div>
      </div>

      {/* Interviewer Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/20 border border-slate-700/80 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-start gap-4">
          {/* Avatar with speaking sound wave pulse */}
          <div className="relative shrink-0">
            <div
              className={`h-14 w-14 rounded-2xl flex items-center justify-center text-2xl bg-gradient-to-tr from-slate-800 to-slate-700 border transition-all duration-300 ${
                isSpeaking
                  ? "border-blue-400 shadow-lg shadow-blue-500/30 scale-105"
                  : "border-slate-700 shadow-md"
              }`}
            >
              <span>{persona.avatar}</span>
            </div>

            {/* Speaking animated indicator */}
            {isSpeaking && (
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-blue-500 text-[9px] text-white items-center justify-center font-bold">
                  ♫
                </span>
              </span>
            )}
          </div>

          {/* Details & Question */}
          <div className="flex-1 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>{persona.name}</span>
                  <span className="text-[11px] font-semibold text-slate-400 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700">
                    {persona.title}
                  </span>
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xs text-slate-400 italic">{persona.tone}</p>
                  <span className="text-[10px] font-mono text-emerald-400/90 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-500/20">
                    {audioSourceType === "gemini_neural" ? "Studio Human Voice" : "Natural Neural Voice"}
                  </span>
                </div>
              </div>

              {/* TTS Audio toggle/replay button */}
              <button
                onClick={handleToggleSpeech}
                disabled={isLoadingAudio}
                className={`p-2 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  isSpeaking
                    ? "bg-blue-500/20 text-blue-300 border-blue-400 animate-pulse"
                    : "bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                }`}
                title={isSpeaking ? "Pause audio" : "Listen to human voice"}
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="h-4 w-4 text-blue-400 animate-spin" />
                    <span className="hidden sm:inline">Synthesizing...</span>
                  </>
                ) : isSpeaking ? (
                  <>
                    <Volume2 className="h-4 w-4 text-blue-400 animate-bounce" />
                    <span className="hidden sm:inline">Speaking...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-slate-400" />
                    <span className="hidden sm:inline">Replay Voice</span>
                  </>
                )}
              </button>
            </div>

            {/* Clarification Callout if candidate asked for clarification */}
            {activeClarification && (
              <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/30 space-y-1.5">
                <span className="text-[11px] font-extrabold uppercase text-amber-300 flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                  Interviewer Clarification &amp; Constraints:
                </span>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed italic">
                  &ldquo;{activeClarification.interviewerReply}&rdquo;
                </p>
              </div>
            )}

            {/* Question Text */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90 text-slate-100 font-medium text-base sm:text-lg leading-relaxed shadow-inner">
              <p>{activeClarification ? activeClarification.updatedQuestion : question.questionText}</p>
            </div>

            {/* Tags row: Focus area & Follow-up context */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                Focus: {question.focusArea}
              </span>

              {question.followUpContext && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                  Follow-up: {question.followUpContext}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Wrap-up dialogue history (when candidate asked questions) */}
      {wrapUpDialogues && wrapUpDialogues.length > 0 && (
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-indigo-500/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-indigo-400" />
              Candidate Q&amp;A Wrap-up Discussion
            </span>
            {onFinishWrapUp && (
              <button
                onClick={onFinishWrapUp}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                Done with Questions • Finish &amp; Score
              </button>
            )}
          </div>

          <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
            {wrapUpDialogues.map((item, i) => (
              <div key={i} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="text-xs text-blue-300 font-semibold flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-blue-400" />
                  <span>You Asked: &ldquo;{item.candidateQuestion}&rdquo;</span>
                </div>
                <div className="text-xs text-slate-200 leading-relaxed pl-5 border-l-2 border-indigo-500/40">
                  <span className="font-semibold text-indigo-300">{persona.name}: </span>
                  {item.interviewerAnswer}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
