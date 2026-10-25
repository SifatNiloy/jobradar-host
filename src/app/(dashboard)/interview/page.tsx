"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  InterviewSession,
  InterviewTarget,
  InterviewType,
  SeniorityLevel,
  InterviewerPersona,
  INTERVIEWER_PERSONAS,
} from "@/types/interview";
import { Job } from "@/types/job";
import { MicTester } from "@/components/interview/mic-tester";
import { AudioRecorder } from "@/components/interview/audio-recorder";
import { InterviewerAvatar } from "@/components/interview/interviewer-avatar";
import { Scorecard } from "@/components/interview/scorecard";
import { interviewAudio } from "@/lib/interview-audio";
import { VoiceSelector } from "@/components/interview/voice-selector";
import {
  Mic,
  Award,
  Target,
  Compass,
  UserCheck,
  Link2,
  FileText,
  Code2,
  Briefcase,
  History,
  ArrowRight,
  Loader2,
  Trash2,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Play,
  Clock,
  Trophy,
  Volume2,
} from "lucide-react";

export default function InterviewPage() {
  return (
    <Suspense fallback={<InterviewLoadingFallback />}>
      <InterviewPageContent />
    </Suspense>
  );
}

function InterviewLoadingFallback() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 space-y-4">
      <Loader2 className="h-10 w-10 text-blue-500 animate-spin" />
      <p className="text-slate-400 text-sm font-medium">Loading Mock Interview Studio...</p>
    </div>
  );
}

function InterviewPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const prefilledJobId = searchParams.get("jobId");
  const lastPrefilledJobIdRef = useRef<string | null>(null);

  // State
  const [activeTab, setActiveTab] = useState<InterviewType>("job_link");
  const [showHistory, setShowHistory] = useState(false);
  const [currentSession, setCurrentSession] = useState<InterviewSession | null>(null);
  const [isMicCheckStep, setIsMicCheckStep] = useState(false);

  // Form Fields
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [skillsInput, setSkillsInput] = useState("React, TypeScript, Next.js, System Design, REST APIs");
  const [seniorityLevel, setSeniorityLevel] = useState<SeniorityLevel>("mid");
  const [totalQuestions, setTotalQuestions] = useState<number>(10);
  const [selectedPersona, setSelectedPersona] = useState<InterviewerPersona>("friendly_lead");
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("Orus"); // Default: deep male voice

  // Sync chosen voice to audio singleton whenever it changes
  useEffect(() => {
    interviewAudio.setVoice(selectedVoiceId);
  }, [selectedVoiceId]);

  // Fetch all jobs for quick dropdown selection
  const { data: jobs = [] } = useQuery<Job[]>({
    queryKey: ["jobs"],
    queryFn: async () => {
      const res = await fetch("/api/jobs");
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : data.jobs || [];
    },
    staleTime: 60000,
  });

  // Fetch past interview history
  const { data: pastInterviews = [], refetch: refetchHistory } = useQuery<InterviewSession[]>({
    queryKey: ["interviews"],
    queryFn: async () => {
      const res = await fetch("/api/interview");
      if (!res.ok) return [];
      const data = await res.json();
      return data.sessions || [];
    },
    staleTime: 30000,
  });

  // Automatically prefill if jobId query parameter is passed from Discover / Saved Jobs
  useEffect(() => {
    if (prefilledJobId) {
      // If user navigated to a different job from Discover, terminate any previous job's session
      if (lastPrefilledJobIdRef.current !== prefilledJobId) {
        lastPrefilledJobIdRef.current = prefilledJobId;
        if (currentSession && currentSession.target.jobId !== prefilledJobId) {
          interviewAudio.stop();
          setCurrentSession(null);
          setIsMicCheckStep(false);
        }
      }

      if (jobs.length > 0) {
        const foundJob = jobs.find((j) => j.id === prefilledJobId);
        if (foundJob) {
          setJobTitle(foundJob.title);
          setCompany(foundJob.company);
          setJobUrl(foundJob.sourceUrl || "");
          setJobDescription(foundJob.description || "");
          if (foundJob.requiredSkills && foundJob.requiredSkills.length > 0) {
            setSkillsInput(foundJob.requiredSkills.join(", "));
          }
          if (foundJob.seniorityLevel) {
            const s = foundJob.seniorityLevel.toLowerCase();
            if (["junior", "mid", "senior", "lead"].includes(s)) {
              setSeniorityLevel(s as SeniorityLevel);
            }
          }
          setActiveTab("job_description");

          // In case currentSession exists but belonged to another company (e.g. Optimizely)
          if (currentSession && currentSession.target.company !== foundJob.company) {
            interviewAudio.stop();
            setCurrentSession(null);
            setIsMicCheckStep(false);
          }
        }
      }
    }
  }, [prefilledJobId, jobs, currentSession]);

  // Mutations
  const startInterviewMutation = useMutation({
    mutationFn: async (target: InterviewTarget) => {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", target }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to start interview");
      }
      return res.json() as Promise<{
        session: InterviewSession;
        initialAudio?: {
          audioBase64: string;
          mimeType: string;
          voiceName: string;
        } | null;
      }>;
    },
    onSuccess: (data) => {
      if (data.initialAudio && data.session.exchanges[0]?.question) {
        interviewAudio.preloadAudio(
          data.session.exchanges[0].question.questionText,
          data.session.target.persona,
          data.initialAudio.audioBase64,
          data.initialAudio.mimeType,
          data.initialAudio.voiceName
        );
      }
      setCurrentSession(data.session);
      setIsMicCheckStep(false);
      refetchHistory();
    },
  });

  const nextQuestionMutation = useMutation({
    mutationFn: async ({ answer, duration }: { answer: string; duration: number }) => {
      if (!currentSession) throw new Error("No active session");
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "next",
          sessionId: currentSession.id,
          candidateAnswer: answer,
          audioDurationSeconds: duration,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to submit answer");
      }
      return res.json() as Promise<{
        session: InterviewSession;
        isFinished?: boolean;
        isClarification?: boolean;
        isWrapUpDialogue?: boolean;
        speechText?: string;
        speechAudio?: { audioBase64: string; mimeType: string; voiceName: string } | null;
        nextAudio?: { audioBase64: string; mimeType: string; voiceName: string } | null;
      }>;
    },
    onSuccess: (data) => {
      if (data.isFinished) {
        // Run full evaluation
        evaluateInterviewMutation.mutate(data.session.id);
      } else {
        // Preload next audio into client cache for 0ms voice latency
        if (data.isClarification && data.speechAudio) {
          const spoken = data.speechText ||
            (data.session.activeClarification
              ? `${data.session.activeClarification.interviewerReply} ${data.session.activeClarification.updatedQuestion}`
              : "");
          if (spoken) {
            interviewAudio.preloadAudio(
              spoken,
              data.session.target.persona,
              data.speechAudio.audioBase64,
              data.speechAudio.mimeType,
              data.speechAudio.voiceName
            );
          }
        } else if (data.isWrapUpDialogue && data.speechAudio && data.speechText) {
          interviewAudio.preloadAudio(
            data.speechText,
            data.session.target.persona,
            data.speechAudio.audioBase64,
            data.speechAudio.mimeType,
            data.speechAudio.voiceName
          );
        } else if (data.nextAudio) {
          const currentEx = data.session.exchanges[data.session.currentQuestionIndex];
          if (currentEx?.question) {
            interviewAudio.preloadAudio(
              currentEx.question.questionText,
              data.session.target.persona,
              data.nextAudio.audioBase64,
              data.nextAudio.mimeType,
              data.nextAudio.voiceName
            );
          }
        }
        setCurrentSession(data.session);
      }
    },
  });

  const evaluateInterviewMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      if (currentSession) {
        setCurrentSession({ ...currentSession, status: "evaluating" });
      }
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate",
          sessionId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to evaluate interview");
      }
      const data = await res.json();
      return data.session as InterviewSession;
    },
    onSuccess: (completedSession) => {
      setCurrentSession(completedSession);
      refetchHistory();
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/interview?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete interview");
      return id;
    },
    onSuccess: (id) => {
      if (currentSession?.id === id) {
        setCurrentSession(null);
      }
      refetchHistory();
    },
  });

  // Handle Starting Setup
  const handleInitiateSetup = () => {
    // Validate
    const parsedSkills = skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    let finalTitle = jobTitle.trim();
    let finalCompany = company.trim();

    if (!finalTitle) {
      if (activeTab === "custom_skills") {
        finalTitle = "Full Stack Engineer";
      } else if (jobUrl) {
        try {
          const u = new URL(jobUrl);
          finalTitle = "Software Engineer";
          finalCompany = u.hostname.replace("www.", "");
        } catch {
          finalTitle = "Software Engineer";
        }
      } else {
        finalTitle = "Software Engineer";
      }
    }

    if (!finalCompany) {
      finalCompany = "Tech Company";
    }

    // Go to mic check step
    setIsMicCheckStep(true);
  };

  const handleMicApproved = () => {
    const parsedSkills = skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const target: InterviewTarget = {
      type: activeTab,
      jobId: prefilledJobId || undefined,
      jobTitle: jobTitle.trim() || "Software Engineer",
      company: company.trim() || "Tech Company",
      jobDescription: jobDescription.trim() || undefined,
      jobUrl: jobUrl.trim() || undefined,
      skills: parsedSkills.length > 0 ? parsedSkills : ["Full Stack Development", "System Design"],
      seniorityLevel,
      totalQuestions,
      persona: selectedPersona,
      voiceId: selectedVoiceId || interviewAudio.getVoiceId() || undefined,
    };

    startInterviewMutation.mutate(target);
  };

  const handleAnswerSubmit = (answer: string, durationSeconds: number) => {
    nextQuestionMutation.mutate({ answer, duration: durationSeconds });
  };

  // ==========================================================================
  // VIEW: MIC CHECK
  // ==========================================================================
  if (isMicCheckStep) {
    return (
      <div className="py-8 sm:py-12 px-4 max-w-4xl mx-auto">
        <MicTester
          onPermissionGranted={handleMicApproved}
          onCancel={() => setIsMicCheckStep(false)}
        />
      </div>
    );
  }

  // ==========================================================================
  // VIEW: EVALUATING ANIMATION
  // ==========================================================================
  if (currentSession?.status === "evaluating") {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 max-w-2xl mx-auto text-center space-y-6">
        <div className="relative">
          <div className="h-24 w-24 rounded-3xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-emerald-500 flex items-center justify-center shadow-2xl shadow-blue-500/30 animate-pulse text-white">
            <Award className="h-12 w-12" />
          </div>
          <div className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center">
            <Loader2 className="h-4 w-4 text-emerald-400 animate-spin" />
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            AI Bar Raiser Evaluating Interview...
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
            Analyzing your answers across technical depth, system architecture, communication clarity, and situational maturity.
          </p>
        </div>

        {/* Progress Checklist */}
        <div className="w-full max-w-md p-5 rounded-2xl bg-slate-900/80 border border-slate-800 text-left space-y-3 shadow-xl">
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Transcribing all spoken exchanges</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Calculating individual question scores (0–10)</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-blue-400 font-semibold">
            <Loader2 className="h-4 w-4 animate-spin shrink-0 text-blue-400" />
            <span>Synthesizing 100-mark performance scorecard &amp; model answers</span>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW: SCORECARD / COMPLETED
  // ==========================================================================
  if (currentSession?.status === "completed") {
    return (
      <div className="py-6 sm:py-10 px-4">
        <Scorecard
          session={currentSession}
          onRetake={() => {
            interviewAudio.stop();
            if (currentSession.target) {
              setIsMicCheckStep(true);
            }
          }}
          onStartNew={() => {
            interviewAudio.stop();
            setCurrentSession(null);
          }}
        />
      </div>
    );
  }

  // ==========================================================================
  // VIEW: LIVE INTERVIEW ROOM (IN PROGRESS)
  // ==========================================================================
  if (currentSession?.status === "in_progress") {
    const activeExchange = currentSession.exchanges[currentSession.exchanges.length - 1];
    const currentQ = activeExchange?.question;
    const isWrapUp = currentSession.currentQuestionIndex >= currentSession.totalQuestions || currentQ?.phase === "wrap_up";

    return (
      <div className="py-6 px-4 max-w-4xl mx-auto space-y-6">
        {/* Top Header info */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider">
                  Live Mock Interview
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 capitalize">
                  {currentSession.target.seniorityLevel} Level
                </span>
              </div>
              <div className="text-sm font-bold text-white flex items-center gap-1.5 mt-0.5">
                <span>{currentSession.target.jobTitle}</span>
                <span className="text-slate-500 font-normal">at</span>
                <span className="text-emerald-300 font-semibold">{currentSession.target.company}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center flex-wrap justify-end">
            {/* Voice selector — compact mode during live interview */}
            <VoiceSelector
              selectedVoiceId={selectedVoiceId}
              onChange={(id) => {
                setSelectedVoiceId(id);
                interviewAudio.setVoice(id);
                if (currentSession) {
                  setCurrentSession({
                    ...currentSession,
                    target: { ...currentSession.target, voiceId: id },
                  });
                }
              }}
              compact
            />
            <button
              onClick={() => {
                if (confirm("Exit this mock interview without saving? Your session will be discarded and you will return to setup.")) {
                  interviewAudio.stop();
                  deleteSessionMutation.mutate(currentSession.id);
                  setCurrentSession(null);
                  setIsMicCheckStep(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-all border border-slate-700 cursor-pointer shadow-sm"
            >
              Exit to Setup / Switch Job
            </button>

            <button
              onClick={() => {
                const answeredCount = currentSession.exchanges.filter(
                  (e) => e.candidateAnswer && e.candidateAnswer.trim().length > 0 && e.candidateAnswer.trim() !== "(No answer provided)"
                ).length;

                if (answeredCount === 0) {
                  if (confirm("You haven't submitted any answers yet. Ending now will record a score of 0/100 (No Hire). Are you sure you want to end and score?")) {
                    interviewAudio.stop();
                    evaluateInterviewMutation.mutate(currentSession.id);
                  }
                } else {
                  if (confirm(`You have answered ${answeredCount} of ${currentSession.totalQuestions} questions. Are you sure you want to end early and calculate your score?`)) {
                    interviewAudio.stop();
                    evaluateInterviewMutation.mutate(currentSession.id);
                  }
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 hover:text-rose-200 text-xs font-semibold transition-all border border-rose-800/40 cursor-pointer shadow-sm"
            >
              End Interview &amp; Score
            </button>
          </div>
        </div>

        {/* Interviewer Avatar & Question Card */}
        {currentQ && (
          <InterviewerAvatar
            personaKey={currentSession.target.persona}
            question={currentQ}
            currentIndex={currentSession.currentQuestionIndex}
            totalQuestions={currentSession.totalQuestions}
            activeClarification={currentSession.activeClarification}
            wrapUpDialogues={currentSession.wrapUpDialogues}
            onFinishWrapUp={() => evaluateInterviewMutation.mutate(currentSession.id)}
          />
        )}

        {/* Candidate Audio & Speech-to-Text Input Area */}
        <AudioRecorder
          onAnswerSubmitted={handleAnswerSubmit}
          isSubmitting={nextQuestionMutation.isPending || evaluateInterviewMutation.isPending}
          questionNumber={currentSession.currentQuestionIndex}
          isWrapUpPhase={isWrapUp}
          hasClarification={Boolean(currentSession.activeClarification)}
        />
      </div>
    );
  }

  // ==========================================================================
  // VIEW: PAST SESSIONS DRAWER / MODAL
  // ==========================================================================
  if (showHistory) {
    return (
      <div className="py-8 px-4 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <History className="h-6 w-6 text-blue-400" />
              Past Mock Interview Reports
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Review your previous interview scores, model answers, and progress over time.
            </p>
          </div>

          <button
            onClick={() => setShowHistory(false)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            Back to Setup
          </button>
        </div>

        {pastInterviews.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3">
            <Trophy className="h-10 w-10 text-slate-600 mx-auto" />
            <p className="text-slate-300 font-semibold">No interviews completed yet</p>
            <p className="text-slate-500 text-xs">Start your first mock interview to build your readiness report!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pastInterviews.map((sess) => (
              <div
                key={sess.id}
                className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">
                      {sess.target.jobTitle}
                    </span>
                    <span className="text-xs text-slate-400">@ {sess.target.company}</span>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {sess.target.seniorityLevel}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
                    <span>{new Date(sess.createdAt).toLocaleDateString()}</span>
                    <span>•</span>
                    <span>{sess.exchanges.length} Questions</span>
                    {sess.hiringVerdict && (
                      <>
                        <span>•</span>
                        <span className="text-emerald-400 font-semibold">{sess.hiringVerdict}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  {sess.overallScore !== undefined && (
                    <div className="text-right">
                      <div className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">
                        {sess.overallScore}/100
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      setCurrentSession(sess);
                      setShowHistory(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-500/20"
                  >
                    <span>View Scorecard</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>

                  <button
                    onClick={() => deleteSessionMutation.mutate(sess.id)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Delete session"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // VIEW: SETUP & CONFIGURATION PAGE
  // ==========================================================================
  return (
    <div className="py-6 sm:py-10 px-4 max-w-4xl mx-auto space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-blue-950/40 via-slate-900 to-indigo-950/30 border border-slate-700/80 shadow-2xl backdrop-blur-xl relative">
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
        </div>

        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-xs font-bold text-blue-300">
            <Mic className="h-3.5 w-3.5 text-blue-400 animate-pulse" />
            <span>Voice-Powered AI Mock Interview Studio</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            100% Real-Life Interview Simulator
          </h1>

          <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
            Practice answering realistic, adaptive technical and behavioral questions out loud with speech recognition. Get scored on a 100-mark bar raiser scale with model answers.
          </p>
        </div>

        <div className="flex items-center gap-3 relative z-30 self-start sm:self-center shrink-0 flex-wrap">
          {/* Top Voice Selector Dropdown with Voice name and details */}
          <VoiceSelector
            selectedVoiceId={selectedVoiceId}
            onChange={(id) => setSelectedVoiceId(id)}
            compact
          />

          {pastInterviews.length > 0 && (
            <button
              onClick={() => setShowHistory(true)}
              className="px-4 py-2.5 rounded-2xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shrink-0 shadow-lg"
            >
              <History className="h-4 w-4 text-blue-400" />
              <span>History ({pastInterviews.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Target Setup Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-6">
        <div>
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2 mb-1">
            <Briefcase className="h-4 w-4 text-emerald-400" />
            1. Select Interview Target &amp; Job Context
          </h2>
          <p className="text-xs text-slate-400">
            Choose how you want to configure this mock interview session.
          </p>
        </div>

        {/* Discovered Job Quick Status Card */}
        {prefilledJobId && company && jobTitle && (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-950/40 via-emerald-950/30 to-slate-900 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" />
                Target Job Selected from Discover
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">
                {jobTitle} <span className="text-slate-400 font-normal">at</span> <span className="text-emerald-300 font-extrabold">{company}</span>
              </h3>
              <p className="text-xs text-slate-400">
                Job requirements &amp; tech stack pre-filled. Ready to practice!
              </p>
            </div>

            <button
              onClick={handleInitiateSetup}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:via-emerald-500 hover:to-cyan-500 text-white text-xs font-bold shadow-md shadow-emerald-900/30 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
            >
              <span>Start Interview for this Job</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Input Mode Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-slate-950/80 border border-slate-800">
          {[
            { id: "job_link", label: "Job Post URL", icon: Link2 },
            { id: "job_description", label: "Paste Description", icon: FileText },
            { id: "custom_skills", label: "Skills & Role", icon: Code2 },
            { id: "from_saved", label: "Discovered Jobs", icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id || (tab.id === "from_saved" && prefilledJobId);

            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === "from_saved") {
                    setActiveTab("job_description");
                  } else {
                    setActiveTab(tab.id as InterviewType);
                  }
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Dropdown: Pick from Discovered / Saved Jobs */}
        {jobs.length > 0 && (
          <div className="p-4 rounded-2xl bg-blue-950/20 border border-blue-500/20 space-y-2">
            <label className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-blue-400" />
              Quick Select from Your Discovered Jobs:
            </label>
            <select
              value={prefilledJobId || ""}
              onChange={(e) => {
                const selected = jobs.find((j) => j.id === e.target.value);
                if (selected) {
                  setJobTitle(selected.title);
                  setCompany(selected.company);
                  setJobUrl(selected.sourceUrl || "");
                  setJobDescription(selected.description || "");
                  if (selected.requiredSkills) setSkillsInput(selected.requiredSkills.join(", "));
                }
              }}
              className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="">-- Choose a job to auto-fill details --</option>
              {jobs.slice(0, 30).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} @ {j.company} ({j.sourceName})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Dynamic Input Forms based on activeTab */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Target Role / Job Title <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Senior Frontend Engineer"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Target Company <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe, Vercel, or Local Tech Firm"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {activeTab === "job_link" && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Job Posting Link / URL
              </label>
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://linkedin.com/jobs/view/... or company career link"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 font-mono text-xs"
              />
            </div>
          )}

          {activeTab === "job_description" && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Job Description Excerpt / Requirements
              </label>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the job responsibilities, tech stack, and qualifications here..."
                rows={5}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 leading-relaxed font-sans"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">
              Core Skills &amp; Keywords to Test (Comma separated)
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="e.g. Next.js, React, Node.js, GraphQL, PostgreSQL, Microservices"
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* 2. Seniority & Interview Length Settings */}
        <div className="pt-4 border-t border-slate-800/80 space-y-4">
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
            <Code2 className="h-4 w-4 text-indigo-400" />
            2. Seniority &amp; Interview Parameters
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Seniority */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Target Seniority Level:
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                {(["junior", "mid", "senior", "lead"] as SeniorityLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeniorityLevel(lvl)}
                    className={`py-2 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                      seniorityLevel === lvl
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Total Questions: 10 to 15 */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Interview Length (10 to 15 Questions):
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                {[10, 12, 15].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setTotalQuestions(cnt)}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      totalQuestions === cnt
                        ? "bg-blue-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cnt} Questions
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Interviewer Persona */}
        <div className="pt-4 border-t border-slate-800/80 space-y-4">
          <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-400" />
            3. Choose Interviewer Persona
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Object.entries(INTERVIEWER_PERSONAS) as [InterviewerPersona, typeof INTERVIEWER_PERSONAS[InterviewerPersona]][]).map(
              ([key, persona]) => {
                const isSelected = selectedPersona === key;
                return (
                  <div
                    key={key}
                    onClick={() => setSelectedPersona(key)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? "bg-blue-950/40 border-blue-500 shadow-md shadow-blue-500/10 ring-1 ring-blue-500/50"
                        : "bg-slate-950/60 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <span className="text-2xl p-2 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                      {persona.avatar}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{persona.name}</span>
                        {isSelected && <span className="h-2 w-2 rounded-full bg-blue-400" />}
                      </div>
                      <p className="text-[11px] font-semibold text-blue-400">{persona.title}</p>
                      <p className="text-xs text-slate-400 leading-snug pt-0.5">{persona.style}</p>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>

        {/* 4. Interviewer Voice */}
        <div className="pt-4 border-t border-slate-800/80 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2 mb-1">
              <Volume2 className="h-4 w-4 text-blue-400" />
              4. Choose Interviewer Voice
            </h2>
            <p className="text-xs text-slate-400">
              Pick the voice that will ask you questions. Click the mic icon on any voice to hear a live preview.
            </p>
          </div>

          <VoiceSelector
            selectedVoiceId={selectedVoiceId}
            onChange={(id) => setSelectedVoiceId(id)}
          />
        </div>

        {/* Action Button */}
        <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Next step: Microphone check to ensure your voice is heard clearly.</span>
          </div>

          <button
            onClick={handleInitiateSetup}
            disabled={startInterviewMutation.isPending}
            className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:via-emerald-500 hover:to-cyan-500 text-white font-extrabold text-sm flex items-center gap-2 shadow-xl shadow-emerald-900/30 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-50"
          >
            {startInterviewMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Preparing Interview...</span>
              </>
            ) : (
              <>
                <span>Proceed to Mic Check</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
