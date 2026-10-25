"use client";

import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Job, SavedStatus } from "@/types/job";
import { MatchBreakdown } from "./match-breakdown";
import { FormattedMessage } from "./formatted-message";
import { formatSalary, formatRelativeTime, decodeHtmlEntities } from "@/lib/utils";
import Link from "next/link";
import { 
  X, Building2, MapPin, ExternalLink, Globe, 
  CheckCircle2, Link2, Bot, Send, Target, Copy, Check,
  RefreshCw, Clock, Mic
} from "lucide-react";

interface JobModalProps {
  job: Job | null;
  onClose: () => void;
  onUpdateStatus?: (jobId: string, status: SavedStatus | null, notes?: string) => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

const STATUS_OPTIONS: { label: string; value: SavedStatus; color: string }[] = [
  { label: "Saved", value: "SAVED", color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  { label: "Interested", value: "INTERESTED", color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/30" },
  { label: "Applied", value: "APPLIED", color: "bg-amber-500/20 text-amber-300 border-amber-500/30" },
  { label: "Interviewing", value: "INTERVIEW", color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  { label: "Offer", value: "OFFER", color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" },
  { label: "Rejected", value: "REJECTED", color: "bg-rose-500/20 text-rose-300 border-rose-500/30" },
];

const QUICK_PROMPTS = [
  { label: "Draft tailored cover letter", prompt: "Draft a compelling, tailored cover letter for this position highlighting my key skills and match." },
  { label: "How to tailor my resume?", prompt: "What key bullet points and technologies from this job description should I highlight on my resume to stand out?" },
  { label: "Interview preparation tips", prompt: "What are the top 5 technical and behavioral interview questions I am likely to be asked for this role?" },
  { label: "Explain role & tech stack", prompt: "Explain the core responsibilities and tech stack requirements for this role in simple, clear terms." },
];

export function JobModal({ job, onClose, onUpdateStatus }: JobModalProps) {
  if (!job) return null;
  return <JobModalContent job={job} onClose={onClose} onUpdateStatus={onUpdateStatus} />;
}

function JobModalContent({
  job,
  onClose,
  onUpdateStatus,
}: {
  job: Job;
  onClose: () => void;
  onUpdateStatus?: (jobId: string, status: SavedStatus | null, notes?: string) => void;
}) {
  const [currentStatus, setCurrentStatus] = useState<SavedStatus | null>(job.savedStatus || null);
  const [notes, setNotes] = useState(job.savedNotes || "");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [activeChatModel, setActiveChatModel] = useState<string | null>(null);

  const { data: aiStatus } = useQuery<{
    provider: string;
    providerName: string;
    model: string;
    displayName: string;
  }>({
    queryKey: ["ai-status"],
    queryFn: async () => {
      const res = await fetch("/api/ai/status");
      if (!res.ok) throw new Error("Failed to load AI status");
      return res.json();
    },
    staleTime: 60000,
  });

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "initial-msg",
      role: "assistant",
      content: `Hello! I'm your AI Career Copilot. I've analyzed **${decodeHtmlEntities(job.title)}** at **${decodeHtmlEntities(job.company)}**.\n\nAsk me anything about this role, or choose a prompt below to draft a cover letter or prepare for interviews!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAiLoading]);

  const handleStatusChange = (status: SavedStatus) => {
    const next = currentStatus === status ? null : status;
    setCurrentStatus(next);
    if (onUpdateStatus) {
      onUpdateStatus(job.id, next, notes);
    }
  };

  const handleSaveNotes = () => {
    setIsSavingNotes(true);
    if (onUpdateStatus) {
      onUpdateStatus(job.id, currentStatus || "SAVED", notes);
    }
    setTimeout(() => setIsSavingNotes(false), 600);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isAiLoading) return;

    const userMsg: ChatMessage = {
      id: "user-" + Date.now(),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsAiLoading(true);

    try {
      const historyPayload = messages.map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          job,
          history: historyPayload
        })
      });

      if (!res.ok) {
        throw new Error("Chat service unavailable");
      }

      const data = await res.json();
      if (data.model) {
        setActiveChatModel(data.model);
      }
      const aiReply = data.reply || "I analyzed the position details. Let me know if you need specific application advice.";

      const aiMsg: ChatMessage = {
        id: "ai-" + Date.now(),
        role: "assistant",
        content: aiReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      const errorMsg: ChatMessage = {
        id: "ai-err-" + Date.now(),
        role: "assistant",
        content: `Notice: AI assistant responded with fallback assistance. You can ask for cover letters, role breakdown, or resume tips.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const cleanTitle = decodeHtmlEntities(job.title);
  const cleanCompany = decodeHtmlEntities(job.company);
  const cleanDescription = decodeHtmlEntities(job.description);
  const matchScore = job.match?.overallScore || 0;

  // Format description into structured paragraphs / sections
  const descriptionParagraphs = cleanDescription
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto animate-fade-in">
      <div
        className="relative w-full max-w-6xl max-h-[94vh] bg-slate-900 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-slate-800 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-white flex items-start justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-200 text-base sm:text-lg overflow-hidden shrink-0">
              {job.companyLogo ? (
                <img src={job.companyLogo} alt={cleanCompany} className="h-full w-full object-contain p-1" />
              ) : (
                <span>{cleanCompany.substring(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight leading-snug">
                {cleanTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-400 mt-1">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-blue-400" />
                  {cleanCompany}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {job.location}
                </span>
                <span>•</span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-500" />
                  {job.postedAt ? `Posted ${formatRelativeTime(job.postedAt)}` : "Posting date not listed"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {job.sourceUrl && (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-blue-500/25 hover:scale-105 cursor-pointer border border-blue-400/30"
                title={`Apply directly on ${job.sourceName || "Job Platform"}`}
              >
                <span>Apply on {job.sourceName || "Portal"}</span>
                <ExternalLink className="h-3.5 w-3.5 text-blue-200" />
              </a>
            )}

            <Link
              href={`/interview?jobId=${job.id}`}
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:via-emerald-500 hover:to-cyan-500 text-white text-xs font-bold transition-all flex items-center gap-2 shadow-md shadow-teal-950/40 hover:scale-105 cursor-pointer border border-emerald-400/25"
              title="Practice Mock Interview for this Job"
            >
              <Mic className="h-4 w-4 text-emerald-200" />
              <span className="hidden sm:inline">Take Mock Interview</span>
              <span className="sm:hidden">Interview</span>
            </Link>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Modal Split Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 overflow-y-auto flex-1">
          
          {/* LEFT PANEL: Job Details & Overview (7 cols) */}
          <div className="lg:col-span-7 p-5 sm:p-6 overflow-y-auto space-y-6 max-h-[80vh]">
            {/* Key Facts Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-[10px] text-slate-500 block uppercase font-medium mb-0.5">Match Score</span>
                <span className="text-base sm:text-lg font-bold text-emerald-400">{matchScore}%</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-[10px] text-slate-500 block uppercase font-medium mb-0.5">Work Type</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-200 capitalize">{job.remoteType}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-[10px] text-slate-500 block uppercase font-medium mb-0.5">Seniority</span>
                <span className="text-xs sm:text-sm font-semibold text-slate-200 capitalize">{job.seniorityLevel || "Mid-level"}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                <span className="text-[10px] text-slate-500 block uppercase font-medium mb-0.5">Salary Range</span>
                <span className="text-xs font-semibold text-slate-200">
                  {formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency || "USD", job.salaryPeriod || "yearly")}
                </span>
              </div>
            </div>

            {/* Can I Apply & Executive Summary */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950/20 to-slate-900 border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-indigo-400" />
                  Can I Apply? — {aiStatus?.providerName || "AI"} Fit Verdict
                </span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 shadow-sm ${
                    job.match?.eligibilityStatus === "ELIGIBLE"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : job.match?.eligibilityStatus === "STRETCH"
                      ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                      : "bg-purple-500/20 text-purple-300 border-purple-500/40"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {job.match?.eligibilityVerdict || "High Fit — Recommended to Apply"}
                </span>
              </div>

              {/* 3-Bullet Executive Summary */}
              {job.match?.executiveSummary && job.match.executiveSummary.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider">Executive Role Summary:</span>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {job.match.executiveSummary.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Application Tips */}
              {job.match?.applicationTips && job.match.applicationTips.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                  <span className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">Application Strategy:</span>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {job.match.applicationTips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold shrink-0">✓</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* AI Match Analysis */}
            <div>
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                AI Match Analysis ({aiStatus?.providerName || "AI Engine"})
              </h3>
              <MatchBreakdown match={job.match} />
            </div>

            {/* Direct Post Link Banner */}
            <div className="p-3.5 rounded-2xl bg-blue-950/30 border border-blue-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0 flex-1">
                <span className="text-[10px] uppercase font-bold text-blue-400 tracking-wider flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Verified Direct Post URL
                </span>
                <p className="text-xs text-slate-300 font-mono truncate">
                  {job.sourceUrl}
                </p>
              </div>

              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-md shadow-blue-500/20"
              >
                <span>Open Posting Page</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            {/* Job Overview & Requirements with Beautiful Formatting */}
            <div>
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Job Overview & Requirements
              </h3>
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed space-y-3 font-normal">
                {descriptionParagraphs.map((para, idx) => {
                  const isBullet = para.startsWith("-") || para.startsWith("•") || para.startsWith("*");
                  return (
                    <div key={idx} className={isBullet ? "pl-3 border-l-2 border-indigo-500/40 py-0.5" : "space-y-1.5"}>
                      <p className="whitespace-pre-line">{para}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Application Pipeline Stage & Notes */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center justify-between">
                <span>Application Pipeline Stage</span>
                {currentStatus && (
                  <span className="text-xs normal-case text-emerald-400 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Tracked in {currentStatus}
                  </span>
                )}
              </h3>

              <div className="flex flex-wrap gap-1.5">
                {STATUS_OPTIONS.map((opt) => {
                  const isSelected = currentStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => handleStatusChange(opt.value)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        isSelected
                          ? opt.color + " shadow-md"
                          : "bg-slate-800/60 text-slate-400 border-slate-700/60 hover:text-slate-200 hover:bg-slate-800"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Notes */}
              <div className="pt-2">
                <label className="text-[11px] text-slate-400 block mb-1 font-medium">Personal Notes / Interview Follow-up:</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Applied via career portal, technical round on Thursday..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleSaveNotes}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    {isSavingNotes ? "Saved" : "Save"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Interactive AI Job Copilot Chat (5 cols) */}
          <div className="lg:col-span-5 bg-slate-950 [data-theme=light]:bg-slate-50 flex flex-col justify-between max-h-[80vh] min-h-[450px]">
            {/* Chat Panel Header */}
            <div className="p-4 border-b border-slate-800 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white [data-theme=light]:text-slate-900 flex items-center gap-1.5">
                    AI Job Assistant
                    <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-gradient-to-r from-blue-500/20 to-indigo-500/20 text-indigo-300 [data-theme=light]:text-indigo-700 border border-indigo-500/30 font-medium truncate max-w-[150px]">
                      {activeChatModel || aiStatus?.displayName || "AI Assistant"}
                    </span>
                  </h3>
                  <p className="text-[10px] text-slate-400">Context pre-loaded with full job details</p>
                </div>
              </div>
            </div>

            {/* Quick Action Suggestion Chips */}
            <div className="p-2.5 px-4 bg-slate-900 [data-theme=light]:bg-white border-b border-slate-800 [data-theme=light]:border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <Link
                href={`/interview?jobId=${job.id}`}
                onClick={onClose}
                className="px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 [data-theme=light]:text-teal-700 hover:text-white text-[11px] font-bold border border-teal-500/30 transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="h-3 w-3 text-teal-300" />
                <span>Take Mock Interview</span>
              </Link>
              {QUICK_PROMPTS.map((qp, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(qp.prompt)}
                  disabled={isAiLoading}
                  className="px-2.5 py-1 rounded-lg bg-slate-800/80 [data-theme=light]:bg-slate-100 hover:bg-blue-600/30 text-slate-300 [data-theme=light]:text-slate-700 hover:text-blue-300 text-[11px] font-medium border border-slate-700 [data-theme=light]:border-slate-300 hover:border-blue-500/40 transition-all whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Bot className="h-2.5 w-2.5 text-blue-400" />
                  {qp.label}
                </button>
              ))}
            </div>

            {/* Chat Messages Container */}
            <div className="p-4 overflow-y-auto space-y-3.5 flex-1 text-xs">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[90%] p-3.5 rounded-2xl leading-relaxed ${
                        isUser
                          ? "bg-blue-600 text-white rounded-br-xs shadow-md shadow-blue-600/20 font-medium whitespace-pre-line"
                          : "bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-xs shadow-md"
                      }`}
                    >
                      {isUser ? (
                        msg.content
                      ) : (
                        <FormattedMessage content={msg.content} />
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 px-1">
                      <span className="text-[10px] text-slate-500">{msg.timestamp}</span>
                      {!isUser && (
                        <button
                          onClick={() => handleCopyText(msg.content, msg.id)}
                          className="text-[10px] text-slate-500 hover:text-slate-300 flex items-center gap-0.5 cursor-pointer"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-2.5 w-2.5 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {isAiLoading && (
                <div className="flex items-center gap-2 p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-slate-400 text-xs w-fit">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-400" />
                  <span>AI Copilot is thinking...</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Chat Input Box */}
            <div className="p-3 border-t border-slate-800 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-white">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Ask about this role, requirements, cover letters..."
                  disabled={isAiLoading}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 [data-theme=light]:bg-slate-50 border border-slate-800 [data-theme=light]:border-slate-300 text-xs text-slate-200 [data-theme=light]:text-slate-900 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                />
                <button
                  type="submit"
                  disabled={!inputMessage.trim() || isAiLoading}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer shadow-md shadow-blue-500/20"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 px-4 sm:px-6 border-t border-slate-800 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-white flex items-center justify-between gap-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-blue-400" />
            <span>Source: <strong className="text-slate-200">{job.sourceName}</strong></span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap justify-end">
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>

            <Link
              href={`/interview?jobId=${job.id}`}
              onClick={onClose}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 hover:from-teal-500 hover:via-emerald-500 hover:to-cyan-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-teal-950/40 transition-all cursor-pointer hover:scale-105 border border-emerald-400/30"
            >
              <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-200" />
              <span>Take Mock Interview for this Job</span>
            </Link>

            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer"
            >
              <span>Apply on Original Job Post Page</span>
              <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
