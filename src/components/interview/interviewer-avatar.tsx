"use client";

import { useState, useEffect } from "react";
import { InterviewerPersona, INTERVIEWER_PERSONAS, InterviewQuestion } from "@/types/interview";
import { Volume2, VolumeX, Sparkles, MessageSquare, Lightbulb } from "lucide-react";

interface InterviewerAvatarProps {
  personaKey: InterviewerPersona;
  question: InterviewQuestion;
  currentIndex: number;
  totalQuestions: number;
}

export function InterviewerAvatar({
  personaKey,
  question,
  currentIndex,
  totalQuestions,
}: InterviewerAvatarProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  const persona = INTERVIEWER_PERSONAS[personaKey] || INTERVIEWER_PERSONAS.friendly_lead;

  // Speak question automatically using SpeechSynthesis when question changes
  useEffect(() => {
    if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    // Stop any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(question.questionText);
    utterance.rate = 1.0;
    utterance.pitch = personaKey === "faang_bar_raiser" || personaKey === "supportive_mentor" ? 1.05 : 0.95;

    // Pick an English voice
    const voices = window.speechSynthesis.getVoices();
    const englishVoice = voices.find((v) => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Natural") || v.name.includes("Samantha") || v.name.includes("David")));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);

    return () => {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    };
  }, [question.id, ttsEnabled, personaKey]);

  const handleToggleSpeech = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const utterance = new SpeechSynthesisUtterance(question.questionText);
      utterance.rate = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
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
        {/* Glow behind avatar */}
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
                <p className="text-xs text-slate-400 italic mt-0.5">{persona.tone}</p>
              </div>

              {/* TTS Audio toggle/replay button */}
              <button
                onClick={handleToggleSpeech}
                className={`p-2 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                  isSpeaking
                    ? "bg-blue-500/20 text-blue-300 border-blue-400 animate-pulse"
                    : "bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                }`}
                title={isSpeaking ? "Mute audio" : "Listen to question voice"}
              >
                {isSpeaking ? (
                  <>
                    <Volume2 className="h-4 w-4 text-blue-400 animate-bounce" />
                    <span className="hidden sm:inline">Speaking...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-slate-400" />
                    <span className="hidden sm:inline">Read Aloud</span>
                  </>
                )}
              </button>
            </div>

            {/* Question Text */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90 text-slate-100 font-medium text-base sm:text-lg leading-relaxed shadow-inner">
              <p>{question.questionText}</p>
            </div>

            {/* Tags row: Focus area & Follow-up context */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-indigo-400" />
                Focus: {question.focusArea}
              </span>

              {question.followUpContext && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1.5">
                  <Lightbulb className="h-3 w-3 text-amber-400" />
                  Follow-up: {question.followUpContext}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
