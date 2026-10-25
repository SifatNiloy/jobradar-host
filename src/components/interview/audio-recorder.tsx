"use client";

import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Square, Send, RotateCcw, MessageSquare, Loader2, Volume2, AlertCircle } from "lucide-react";
import { interviewAudio } from "@/lib/interview-audio";

interface AudioRecorderProps {
  onAnswerSubmitted: (answer: string, durationSeconds: number) => void;
  isSubmitting?: boolean;
  questionNumber: number;
  isWrapUpPhase?: boolean;
  hasClarification?: boolean;
}

// Type definitions for Web Speech API
interface IWindowSpeech extends Window {
  webkitSpeechRecognition?: any;
  SpeechRecognition?: any;
}

export function AudioRecorder({
  onAnswerSubmitted,
  isSubmitting = false,
  questionNumber,
  isWrapUpPhase = false,
  hasClarification = false,
}: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [duration, setDuration] = useState(0);
  const [isAiTranscribing, setIsAiTranscribing] = useState(false);
  const [speechApiSupported, setSpeechApiSupported] = useState(true);
  const [liveAudioLevel, setLiveAudioLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Check Web Speech API support
  useEffect(() => {
    if (typeof window !== "undefined") {
      const win = window as IWindowSpeech;
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechRec) {
        setSpeechApiSupported(false);
      }
    }
  }, []);

  // Reset transcript when questionNumber changes
  useEffect(() => {
    setTranscript("");
    setDuration(0);
    stopRecording();
  }, [questionNumber]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopRecording();
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      // Immediately stop interviewer voice so candidate doesn't speak over interviewer
      interviewAudio.stop();

      audioChunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Setup MediaRecorder for fallback transcription
      try {
        const mediaRecorder = new MediaRecorder(stream, {
          mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : "audio/webm",
        });

        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.start(250); // Slice every 250ms
        mediaRecorderRef.current = mediaRecorder;
      } catch (recErr) {
        console.warn("MediaRecorder setup warning:", recErr);
      }

      // Setup audio level meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const pollLevel = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;
          setLiveAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          animFrameRef.current = requestAnimationFrame(pollLevel);
        };
        pollLevel();
      } catch {
        // level meter fallback
      }

      // Setup Web Speech API for real-time live typing
      const win = window as IWindowSpeech;
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (SpeechRec) {
        try {
          const recognition = new SpeechRec();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = "en-US";

          recognition.onresult = (event: any) => {
            let finalStr = "";
            let interimStr = "";
            for (let i = 0; i < event.results.length; i++) {
              const res = event.results[i];
              if (res.isFinal) {
                finalStr += res[0].transcript + " ";
              } else {
                interimStr += res[0].transcript;
              }
            }

            const currentSpoken = (finalStr + interimStr).trim();
            if (currentSpoken) {
              setTranscript(currentSpoken);
            }
          };

          recognition.onerror = (e: any) => {
            console.warn("Speech recognition error:", e.error);
          };

          recognition.start();
          recognitionRef.current = recognition;
        } catch (recInitErr) {
          console.warn("Web Speech API init error:", recInitErr);
        }
      }

      setIsRecording(true);

      // Duration timer
      setDuration(0);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Failed to start voice recording:", err);
      alert("Unable to access microphone. Please check permissions or type your answer directly.");
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setLiveAudioLevel(0);

    // Stop Web Speech
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }

    // Stop MediaRecorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }

    // Stop Stream tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    // If Web Speech didn't catch anything, try AI Audio transcription fallback
    if (!transcript.trim() && audioChunksRef.current.length > 0) {
      await fallbackAiTranscribe();
    }
  };

  const fallbackAiTranscribe = async () => {
    if (audioChunksRef.current.length === 0) return;
    try {
      setIsAiTranscribing(true);
      const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64data = (reader.result as string)?.split(",")?.[1];
        if (!base64data) {
          setIsAiTranscribing(false);
          return;
        }

        const res = await fetch("/api/interview/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: base64data,
            mimeType: "audio/webm",
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.text) {
            setTranscript((prev) => (prev ? `${prev} ${data.text}` : data.text));
          }
        }
        setIsAiTranscribing(false);
      };
    } catch {
      setIsAiTranscribing(false);
    }
  };

  const handleManualSubmit = () => {
    if (isRecording) {
      stopRecording();
    }
    const finalAnswer = transcript.trim() || "(Candidate provided response)";
    onAnswerSubmitted(finalAnswer, duration);
    setTranscript("");
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const getPlaceholder = () => {
    if (isRecording) {
      return "Listening to you speak... Your words will appear here in real-time.";
    }
    if (isWrapUpPhase) {
      return "Ask any questions you have about the company, engineering culture, tech stack, roadmap, or on-call rotation... (or say 'No questions, ready to finish' to conclude).";
    }
    if (hasClarification) {
      return "The interviewer just answered your question above! Now speak or type your answer to the updated question...";
    }
    return "Click 'Start Speaking Answer' above to speak your response into your microphone, or type directly here... (Tip: You can ask for clarification or state assumptions anytime and the interviewer will answer!)";
  };

  const getSubmitLabel = () => {
    if (isWrapUpPhase) return "Ask Question / Submit";
    if (hasClarification) return "Submit Clarified Answer";
    return "Submit Answer";
  };

  return (
    <div className="space-y-4">
      {/* Audio Control Bar */}
      <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-xl flex flex-wrap items-center justify-between gap-3">
        {/* Left: Recording State & Waveform */}
        <div className="flex items-center gap-3">
          {isRecording ? (
            <button
              onClick={stopRecording}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-rose-600/30 cursor-pointer animate-pulse"
            >
              <Square className="h-4 w-4 fill-white" />
              <span>Finish Speaking ({formatTimer(duration)})</span>
            </button>
          ) : (
            <button
              onClick={startRecording}
              disabled={isSubmitting || isAiTranscribing}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-blue-500/25 hover:scale-[1.02] cursor-pointer disabled:opacity-50"
            >
              <Mic className="h-4 w-4 text-white" />
              <span>
                {transcript
                  ? "Speak More / Resume Mic"
                  : isWrapUpPhase
                  ? "Speak Your Question"
                  : "Start Speaking Answer"}
              </span>
            </button>
          )}

          {/* Equalizer animation when recording */}
          {isRecording && (
            <div className="flex items-center gap-1 h-6 px-2.5 py-1 bg-slate-950/70 rounded-lg border border-slate-800">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping mr-1" />
              {Array.from({ length: 8 }).map((_, i) => {
                const height = Math.max(20, Math.min(100, liveAudioLevel * (1 + (i % 3) * 0.3)));
                return (
                  <span
                    key={i}
                    style={{ height: `${height}%` }}
                    className="w-1 bg-gradient-to-t from-blue-500 to-emerald-400 rounded-full transition-all duration-75"
                  />
                );
              })}
            </div>
          )}

          {isAiTranscribing && (
            <span className="flex items-center gap-1.5 text-xs text-blue-400 font-medium">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              AI Transcribing audio...
            </span>
          )}
        </div>

        {/* Right: Helper status & clear */}
        <div className="flex items-center gap-2 text-xs">
          {transcript && (
            <button
              onClick={() => setTranscript("")}
              disabled={isRecording || isSubmitting}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-40"
              title="Clear transcript"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}

          <span className="text-slate-400 font-mono text-[11px] hidden sm:inline">
            {transcript ? `${transcript.split(/\s+/).filter(Boolean).length} words` : "Speak or type response"}
          </span>
        </div>
      </div>

      {/* Answer Transcript Editor Card */}
      <div className="relative rounded-2xl bg-slate-950/70 border border-slate-800 focus-within:border-blue-500/50 transition-colors overflow-hidden">
        <div className="p-3 bg-slate-900/50 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-300 flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5 text-blue-400" />
            {isWrapUpPhase ? "Your Question for the Interviewer" : "Your Answer (Live Speech-to-Text & Editable)"}
          </span>
          <span className="text-[11px] text-slate-500">
            You can speak or edit your text before submitting
          </span>
        </div>

        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder={getPlaceholder()}
          rows={5}
          className="w-full p-4 bg-transparent text-slate-100 placeholder:text-slate-500 text-sm sm:text-base leading-relaxed focus:outline-none resize-none font-sans"
        />

        {/* Bottom submit bar inside editor */}
        <div className="p-3 bg-slate-900/40 border-t border-slate-800/80 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {isRecording
              ? "🔴 Microphone active — speak naturally"
              : isWrapUpPhase
              ? "Ask a question about the team, or say 'all good'"
              : "💡 Tip: Ask for clarification anytime before answering"}
          </span>

          <button
            onClick={handleManualSubmit}
            disabled={isSubmitting || !transcript.trim()}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-emerald-500/25 hover:scale-[1.02] cursor-pointer disabled:opacity-40 disabled:scale-100"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <span>{getSubmitLabel()}</span>
                <Send className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
