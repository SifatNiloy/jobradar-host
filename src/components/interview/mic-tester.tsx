"use client";

import { useState, useEffect, useRef } from "react";
import { Mic, MicOff, CheckCircle2, AlertCircle, Volume2, ShieldCheck, ArrowRight } from "lucide-react";

interface MicTesterProps {
  onPermissionGranted: () => void;
  onCancel?: () => void;
}

export function MicTester({ onPermissionGranted, onCancel }: MicTesterProps) {
  const [permissionStatus, setPermissionStatus] = useState<"prompt" | "granted" | "denied">("prompt");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [hasDetectedVoice, setHasDetectedVoice] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const requestMicAccess = async () => {
    try {
      setErrorMessage(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;
      setPermissionStatus("granted");

      // Setup Web Audio Analyser
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const average = sum / bufferLength;
        const normalized = Math.min(100, Math.round((average / 128) * 100));
        setAudioLevel(normalized);

        if (normalized > 15) {
          setHasDetectedVoice(true);
        }

        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };

      updateLevel();
    } catch (err: unknown) {
      console.error("Mic access error:", err);
      setPermissionStatus("denied");
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("Permission denied") || msg.includes("NotAllowedError")) {
        setErrorMessage("Microphone access was blocked. Please allow microphone permission in your browser address bar.");
      } else {
        setErrorMessage("Could not connect to microphone. Ensure a working mic is plugged in.");
      }
    }
  };

  useEffect(() => {
    // Prompt mic access immediately on mount
    requestMicAccess();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleContinue = () => {
    // Stop local testing stream before entering interview
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    onPermissionGranted();
  };

  return (
    <div className="max-w-xl mx-auto p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-slate-700/80 shadow-2xl backdrop-blur-xl space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex p-3 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 mb-2">
          <Mic className="h-8 w-8 animate-pulse text-blue-400" />
        </div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight">
          Microphone & Audio Setup
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Just like in a real technical interview, you&apos;ll speak your answers out loud. Let&apos;s make sure your microphone is crystal clear.
        </p>
      </div>

      {/* Visualizer & Status */}
      <div className="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {permissionStatus === "granted" ? (
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            ) : permissionStatus === "denied" ? (
              <span className="h-3 w-3 rounded-full bg-rose-500" />
            ) : (
              <span className="h-3 w-3 rounded-full bg-amber-500 animate-pulse" />
            )}
            <span className="text-sm font-semibold text-slate-200">
              {permissionStatus === "granted"
                ? "Microphone Connected & Active"
                : permissionStatus === "denied"
                ? "Microphone Permission Required"
                : "Requesting Microphone Access..."}
            </span>
          </div>

          <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-blue-400" />
            {audioLevel}% Level
          </span>
        </div>

        {/* 16-Bar Animated Equalizer */}
        <div className="h-16 flex items-end justify-center gap-1.5 px-4 bg-slate-900/60 rounded-xl border border-slate-800/80 overflow-hidden">
          {Array.from({ length: 20 }).map((_, i) => {
            // Compute dynamic height based on audioLevel and wave offset
            const offsetMultiplier = Math.sin((i / 20) * Math.PI);
            const barHeight = permissionStatus === "granted"
              ? Math.max(10, Math.min(100, audioLevel * 1.5 * offsetMultiplier + (Math.random() * 8)))
              : 8;

            return (
              <div
                key={i}
                style={{ height: `${barHeight}%` }}
                className={`w-2 rounded-t-full transition-all duration-75 ${
                  permissionStatus === "granted"
                    ? audioLevel > 20
                      ? "bg-gradient-to-t from-blue-600 via-indigo-500 to-emerald-400"
                      : "bg-gradient-to-t from-blue-700 to-indigo-500 opacity-60"
                    : "bg-slate-700 opacity-30"
                }`}
              />
            );
          })}
        </div>

        {/* Voice Detection Hint */}
        {permissionStatus === "granted" && (
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-400">
              Say something like: <span className="text-slate-200 italic">&ldquo;Testing my microphone for JobRadar&rdquo;</span>
            </span>
            {hasDetectedVoice ? (
              <span className="text-emerald-400 font-semibold flex items-center gap-1 shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Voice Detected!
              </span>
            ) : (
              <span className="text-amber-400/90 text-[11px] shrink-0">Speak to test...</span>
            )}
          </div>
        )}

        {/* Error message if denied */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="space-y-1">
              <p className="font-semibold">{errorMessage}</p>
              <button
                onClick={requestMicAccess}
                className="underline hover:text-white font-medium cursor-pointer"
              >
                Click here to retry granting permission
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Security note */}
      <div className="flex items-center gap-3 px-3 text-xs text-slate-400">
        <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
        <span>Your audio is processed locally and privately to transcribe your answers.</span>
      </div>

      {/* Action buttons */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-sm font-semibold transition-all cursor-pointer"
          >
            Back
          </button>
        )}

        <button
          onClick={handleContinue}
          disabled={permissionStatus !== "granted"}
          className={`flex-1 sm:flex-initial px-8 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg ${
            permissionStatus === "granted"
              ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/25 hover:scale-[1.02]"
              : "bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed"
          }`}
        >
          <span>Enter Interview Room</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
