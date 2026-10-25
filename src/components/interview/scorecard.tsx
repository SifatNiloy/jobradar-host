"use client";

import { useState } from "react";
import { InterviewSession, QuestionEvaluation } from "@/types/interview";
import {
  Trophy,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  BookOpen,
  Target,
  ArrowRight,
  Copy,
  Check,
  TrendingUp,
  Brain,
  MessageSquare,
} from "lucide-react";
import Link from "next/link";

interface ScorecardProps {
  session: InterviewSession;
  onRetake: () => void;
  onStartNew: () => void;
}

export function Scorecard({ session, onRetake, onStartNew }: ScorecardProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const answeredCount = session.exchanges.filter(
    (e) => e.candidateAnswer && e.candidateAnswer.trim().length > 0 && e.candidateAnswer.trim() !== "(No answer provided)"
  ).length;

  const overallScore = session.overallScore ?? 0;
  const verdict = session.hiringVerdict || (overallScore >= 75 ? "Hire" : "No Hire");

  const getVerdictStyle = (v: string) => {
    switch (v) {
      case "Strong Hire":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 from-emerald-500/20 to-teal-500/10";
      case "Hire":
        return "bg-blue-500/20 text-blue-300 border-blue-500/40 from-blue-500/20 to-indigo-500/10";
      case "Leaning Hire":
        return "bg-amber-500/20 text-amber-300 border-amber-500/40 from-amber-500/20 to-orange-500/10";
      case "Leaning No Hire":
        return "bg-orange-500/20 text-orange-300 border-orange-500/40 from-orange-500/20 to-rose-500/10";
      default:
        return "bg-rose-500/20 text-rose-300 border-rose-500/40 from-rose-500/20 to-red-500/10";
    }
  };

  const copyIdealAnswer = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Hero 100-Mark Score Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl bg-gradient-to-br ${getVerdictStyle(verdict)} border shadow-2xl backdrop-blur-xl relative overflow-hidden`}>
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 text-center md:text-left flex-1">
            <div className="inline-flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/60 border border-slate-700/60 text-xs font-semibold text-slate-200">
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>Interview Performance Report</span>
              <span>•</span>
              <span className="capitalize">{session.target.seniorityLevel} Level</span>
              <span>•</span>
              <span className="text-slate-300 font-mono">
                {answeredCount} of {session.totalQuestions} Questions Answered
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {session.target.jobTitle} at {session.target.company}
            </h1>

            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {session.executiveSummary ||
                "Comprehensive evaluation across technical mastery, system design, and communication readiness."}
            </p>
          </div>

          {/* Big Score Gauge */}
          <div className="flex flex-col items-center justify-center p-6 rounded-3xl bg-slate-950/80 border border-slate-800 shadow-xl shrink-0 min-w-[200px]">
            <span className="text-xs uppercase font-extrabold text-slate-400 tracking-wider mb-1">
              Final Score
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-5xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-emerald-400">
                {overallScore}
              </span>
              <span className="text-xl font-bold text-slate-500">/100</span>
            </div>

            <div className={`mt-3 px-3.5 py-1 rounded-full text-xs font-extrabold border ${getVerdictStyle(verdict)}`}>
              Verdict: {verdict}
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown & Key Strengths Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        {session.categoryBreakdown && (
          <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
            <h2 className="text-sm font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-400" />
              Competency Breakdown
            </h2>

            <div className="space-y-3.5">
              {[
                { label: "Technical Accuracy", score: session.categoryBreakdown.technicalAccuracy ?? 0, color: "from-blue-500 to-indigo-500" },
                { label: "Communication Clarity", score: session.categoryBreakdown.communicationClarity ?? 0, color: "from-emerald-500 to-teal-500" },
                { label: "Problem Solving & Architecture", score: session.categoryBreakdown.problemSolving ?? 0, color: "from-purple-500 to-pink-500" },
                { label: "Depth of Experience", score: session.categoryBreakdown.experienceDepth ?? 0, color: "from-amber-500 to-orange-500" },
                { label: "Behavioral & Culture Fit", score: session.categoryBreakdown.behavioralCulture ?? 0, color: "from-indigo-500 to-cyan-500" },
              ].map((cat, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{cat.label}</span>
                    <span className="font-bold text-slate-200 font-mono">{cat.score}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${Math.max(0, Math.min(100, cat.score))}%` }}
                      className={`h-full bg-gradient-to-r ${cat.color} rounded-full transition-all duration-500`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Key Strengths & Critical Gaps */}
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              Key Strengths
            </h2>
            <ul className="space-y-1.5">
              {(session.keyStrengths || ["Strong structured communication", "Good foundational knowledge"]).map((str, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{str}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-800">
            <h2 className="text-sm font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Areas to Polish Before Real Interview
            </h2>
            <ul className="space-y-1.5">
              {(session.criticalGaps || ["Add more quantitative metrics and architectural trade-offs"]).map((gap, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Preparation Roadmap */}
      {session.roadmap && session.roadmap.length > 0 && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
          <h2 className="text-sm font-extrabold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Target className="h-4 w-4 text-indigo-400" />
            100% Interview Readiness Roadmap
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {session.roadmap.map((item, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">{item.topic}</span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded uppercase ${
                      item.priority === "High"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : item.priority === "Medium"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                    }`}
                  >
                    {item.priority} Priority
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{item.recommendation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Question-by-Question Deep Dive */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-400" />
            Question-by-Question Breakdown ({session.exchanges.length} Questions)
          </h2>
          <span className="text-xs text-slate-400">Click any question to view strengths &amp; model answers</span>
        </div>

        <div className="space-y-3">
          {session.exchanges.map((ex, idx) => {
            const isExpanded = expandedIndex === idx;
            const evalData = ex.evaluation;
            const hasAns = ex.candidateAnswer && ex.candidateAnswer.trim().length > 0 && ex.candidateAnswer.trim() !== "(No answer provided)";
            const scoreVal = evalData?.score !== undefined ? evalData.score : (hasAns ? 6 : 0);
            const scorePercent = scoreVal * 10;

            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden shadow-lg transition-all"
              >
                {/* Header Row */}
                <button
                  onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                  className="w-full p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 text-left hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-blue-400 shrink-0">
                      Q{ex.question.index}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                          {ex.question.phaseLabel}
                        </span>
                        <span className="text-xs text-slate-400 truncate">
                          Focus: {ex.question.focusArea}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-100 line-clamp-1">
                        {ex.question.questionText}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-extrabold font-mono text-emerald-400">
                        {scoreVal}/10
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {evalData?.verdict || (hasAns ? "Adequate" : "No Answer")}
                      </span>
                    </div>

                    <div className="p-1 rounded-lg bg-slate-800 text-slate-400">
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </div>
                  </div>
                </button>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-4 sm:p-6 border-t border-slate-800/80 bg-slate-950/70 space-y-5">
                    {/* Full Question Text */}
                    <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                        Interviewer Asked:
                      </span>
                      <p className="text-sm font-medium text-slate-200">{ex.question.questionText}</p>
                    </div>

                    {/* Candidate Answer */}
                    <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase text-blue-400 tracking-wider">
                          Your Spoken Response:
                        </span>
                        {ex.audioDurationSeconds && (
                          <span className="text-[11px] font-mono text-slate-500">
                            Spoken in {ex.audioDurationSeconds}s
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed italic whitespace-pre-wrap">
                        &ldquo;{ex.candidateAnswer || "(No answer recorded)"}&rdquo;
                      </p>
                    </div>

                    {/* Strengths & Improvements */}
                    {evalData && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 space-y-2">
                          <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            What Went Well:
                          </span>
                          <ul className="space-y-1 text-xs text-slate-300">
                            {evalData.strengths.map((str, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                <span>{str}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/20 space-y-2">
                          <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                            How to Improve:
                          </span>
                          <ul className="space-y-1 text-xs text-slate-300">
                            {evalData.improvements.map((imp, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="text-amber-400 font-bold shrink-0">▲</span>
                                <span>{imp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Ideal / Model Answer */}
                    {evalData?.idealAnswer && (
                      <div className="p-4 rounded-xl bg-gradient-to-br from-blue-950/30 to-indigo-950/30 border border-blue-500/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                            Model 10/10 Answer:
                          </span>
                          <button
                            onClick={() => copyIdealAnswer(evalData.idealAnswer, idx)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {copiedIndex === idx ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy Answer</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
                          {evalData.idealAnswer}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800">
        <Link
          href="/discover"
          className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-all"
        >
          Back to Discover Jobs
        </Link>

        <div className="flex items-center gap-3">
          <button
            onClick={onRetake}
            className="px-5 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Retake Interview</span>
          </button>

          <button
            onClick={onStartNew}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-blue-500/25 hover:scale-[1.02] cursor-pointer"
          >
            <span>Practice Another Job</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
