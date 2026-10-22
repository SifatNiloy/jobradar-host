"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserProfile } from "@/types/profile";
import { JobFitAnalysisResult } from "@/app/api/analyzer/evaluate/route";
import {
  Sparkles,
  Link as LinkIcon,
  FileText,
  Search,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  GraduationCap,
  MessageSquare,
  Copy,
  Check,
  Send,
  Building2,
  MapPin,
  Bot,
  Zap,
  RefreshCw,
  Clock,
  Briefcase
} from "lucide-react";

const SAMPLE_JOB_DESCRIPTION = `Job Title: Full Stack Developer (Next.js & Node.js)
Company: NexaTech Labs
Location: Remote (Worldwide)
Employment Type: Full-time

About the Role:
We are looking for a driven Full Stack Developer to build modern cloud applications. You will collaborate with our product engineering team to deliver fast, responsive web interfaces and resilient API microservices.

Requirements & Tech Stack:
- 2-3 years of hands-on experience building web applications with React, Next.js, and Node.js.
- Strong proficiency in TypeScript, JavaScript (ES6+), and Tailwind CSS.
- Experience with databases: MongoDB or PostgreSQL.
- Working knowledge of REST APIs and Git version control.
- Bonus: Experience with Docker containers and Redis caching.
- Education: Bachelor's degree in Computer Science, Software Engineering, or equivalent experience.
- Good English communication skills for remote asynchronous collaboration.

What We Offer:
- 100% remote work flexibility.
- Competitive salary and learning budget.`;

export default function AnalyzerPage() {
  // Input states
  const [inputMode, setInputMode] = useState<"url" | "text">("url");
  const [jobUrl, setJobUrl] = useState("");
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [urlFetchError, setUrlFetchError] = useState<string | null>(null);

  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  // Analysis states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<JobFitAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"skills" | "learn" | "experience" | "pitch" | "interview">("skills");

  // Copy state
  const [isCopied, setIsCopied] = useState(false);

  // Chat states
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; content: string; model?: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [isSendingChat, setIsSendingChat] = useState(false);

  // Fetch candidate profile for context display
  const { data: profileData } = useQuery<{ profile: UserProfile }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      return res.json();
    }
  });

  const profile = profileData?.profile;

  // Handle URL fetch
  const handleFetchUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!jobUrl.trim()) return;

    setIsFetchingUrl(true);
    setUrlFetchError(null);

    try {
      const res = await fetch("/api/analyzer/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jobUrl.trim() })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to read job page");
      }

      setJobTitle(data.title || "");
      setCompany(data.company || "");
      setLocation(data.location || "");
      setJobDescription(data.description || "");
      setInputMode("text"); // Switch to description view so user sees extracted content
    } catch (err: any) {
      setUrlFetchError(err.message || "Failed to fetch job link");
    } finally {
      setIsFetchingUrl(false);
    }
  };

  // Handle Job Fit Evaluation
  const handleAnalyzeJob = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!jobDescription.trim()) {
      setAnalysisError("Please paste or fetch a job description first.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const res = await fetch("/api/analyzer/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: jobTitle.trim(),
          company: company.trim(),
          location: location.trim(),
          jobDescription: jobDescription.trim(),
          jobUrl: jobUrl.trim() || undefined
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to evaluate job fit");
      }

      setAnalysisResult(data);
      // Initialize chat with warm AI intro
      setChatMessages([
        {
          role: "assistant",
          content: `Hello ${profile?.name || "there"}! I've completed a thorough analysis of the **${data.jobTitle}** role at **${data.company}**.\n\nYour overall fit score is **${data.overallFitScore}%** (${data.verdict}).\n\nYou can ask me anything about this opening — for example, how to address your skill gaps, whether you should apply right now, or ask me to draft a custom message to the recruiter!`,
          model: data.modelUsed
        }
      ]);
      // Scroll to result
      setTimeout(() => {
        document.getElementById("analysis-hero")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err: any) {
      setAnalysisError(err.message || "Evaluation error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Handle Quick Chat
  const handleSendChat = async (overridePrompt?: string) => {
    const textToSend = overridePrompt || chatInput;
    if (!textToSend.trim() || isSendingChat || !analysisResult) return;

    const newHistory = [...chatMessages, { role: "user" as const, content: textToSend.trim() }];
    setChatMessages(newHistory);
    setChatInput("");
    setIsSendingChat(true);

    try {
      const res = await fetch("/api/analyzer/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend.trim(),
          history: newHistory,
          jobAnalysis: analysisResult,
          jobDescription
        })
      });

      const data = await res.json();
      if (res.ok && data.reply) {
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.reply, model: data.model }
        ]);
      } else {
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Sorry, I ran into an issue answering. Please try asking again." }
        ]);
      }
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Failed to connect to the advisor service. Please check your connection." }
      ]);
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleCopyPitch = () => {
    if (!analysisResult?.tailoredApplicationPitch) return;
    navigator.clipboard.writeText(analysisResult.tailoredApplicationPitch);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleLoadSample = () => {
    setJobTitle("Full Stack Developer (Next.js & Node.js)");
    setCompany("NexaTech Labs");
    setLocation("Remote (Worldwide)");
    setJobDescription(SAMPLE_JOB_DESCRIPTION);
    setInputMode("text");
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fade-in pb-24">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              AI Job Fit Analyzer
            </h1>
            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
              Personalized Advisor
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Paste any job URL or job description. Our AI analyzes your skills, education, experience, and uploaded resume to calculate your exact fit, identify skill gaps, provide a learning roadmap, and coach you.
          </p>
        </div>

        {/* Profile Pill */}
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-4 py-2 rounded-2xl shadow-sm">
          <div className="text-right">
            <p className="text-xs font-bold text-white truncate max-w-[150px]">
              {profile?.name || "Your Profile"}
            </p>
            <p className="text-[11px] text-slate-400">
              {profile?.yearsOfExperience ?? 2} yrs exp • {profile?.skills.length || 0} skills
            </p>
          </div>
          <div className="h-8 w-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-xs">
            {profile?.name?.charAt(0) || "U"}
          </div>
        </div>
      </div>

      {/* Input Box Card */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
        {/* Toggle Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-2 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setInputMode("url")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inputMode === "url"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              <span>Paste Job Link (URL)</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode("text")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inputMode === "text"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Paste Job Description</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            className="text-xs text-blue-400 hover:text-blue-300 font-medium underline flex items-center gap-1 cursor-pointer"
          >
            Load Sample Full-Stack Job
          </button>
        </div>

        {/* URL Input Form */}
        {inputMode === "url" && (
          <form onSubmit={handleFetchUrl} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300">
              Enter Job Circular or Web Page Link
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="url"
                  value={jobUrl}
                  onChange={(e) => setJobUrl(e.target.value)}
                  placeholder="e.g. https://boards.greenhouse.io/... or https://jobs.lever.co/..."
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono"
                />
                <LinkIcon className="h-4 w-4 text-slate-500 absolute left-3.5 top-3.5" />
              </div>

              <button
                type="submit"
                disabled={isFetchingUrl || !jobUrl.trim()}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer shrink-0"
              >
                {isFetchingUrl ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Reading Webpage...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Fetch & Read Job</span>
                  </>
                )}
              </button>
            </div>

            {urlFetchError && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">{urlFetchError}</p>
                  <p className="text-[11px] text-amber-400/80">
                    Tip: If the website uses Cloudflare or a login wall, switch to the "Paste Job Description" tab above and paste the job description text directly.
                  </p>
                </div>
              </div>
            )}
          </form>
        )}

        {/* Text Description Form */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Role Title (Optional)</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Senior Frontend Engineer"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Company (Optional)</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe, Netflix, Startup"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Location (Optional)</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Remote / Dhaka / Worldwide"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Job Description & Responsibilities *
              </label>
              <span className="text-[11px] text-slate-500">
                {jobDescription.length} characters
              </span>
            </div>
            <textarea
              rows={8}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job circular, responsibilities, required technologies, and qualification requirements here..."
              className="w-full p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono text-xs leading-relaxed"
            />
          </div>

          {analysisError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{analysisError}</span>
            </div>
          )}

          {/* Big Action Button */}
          <button
            type="button"
            onClick={handleAnalyzeJob}
            disabled={isAnalyzing || !jobDescription.trim()}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-extrabold text-sm tracking-wide shadow-xl shadow-blue-500/30 border border-blue-400/40 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2.5"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="h-5 w-5 animate-spin text-white" />
                <span>AI is evaluating match against your profile & resume...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5 text-cyan-200" />
                <span>Analyze Job Fit with My Profile & Resume</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Analysis Results Display */}
      {analysisResult && (
        <div id="analysis-hero" className="space-y-8 animate-fade-in">
          {/* Hero Score Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-700/80 p-8 shadow-2xl">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 relative z-10">
              <div className="space-y-4 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border shadow-sm ${
                      analysisResult.overallFitScore >= 75
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        : analysisResult.overallFitScore >= 60
                        ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    }`}
                  >
                    {analysisResult.eligibilityStatus.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-slate-500" />
                    {analysisResult.company}
                  </span>
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-500" />
                    {analysisResult.location}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {analysisResult.verdict}
                </h2>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {analysisResult.fitSummary}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs font-semibold text-slate-400">Target Role:</span>
                  <span className="text-xs font-bold text-white bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    {analysisResult.jobTitle}
                  </span>
                  <span className="text-xs font-semibold text-slate-400 ml-2">Your Profile:</span>
                  <span className="text-xs font-bold text-cyan-300 bg-cyan-950/60 px-2.5 py-1 rounded-lg border border-cyan-800/60">
                    {profile?.title} ({profile?.yearsOfExperience ?? 2} yrs)
                  </span>
                </div>
              </div>

              {/* Radial Fit Score Gauge */}
              <div className="flex flex-col items-center justify-center p-6 rounded-3xl bg-slate-950/80 border border-slate-800 shadow-xl shrink-0 self-center lg:self-auto min-w-[200px]">
                <div className="relative flex items-center justify-center">
                  <svg className="w-32 h-32 transform -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="52"
                      stroke="currentColor"
                      strokeWidth="10"
                      className="text-slate-800"
                      fill="transparent"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="52"
                      stroke="currentColor"
                      strokeWidth="10"
                      className={`${
                        analysisResult.overallFitScore >= 75
                          ? "text-emerald-500"
                          : analysisResult.overallFitScore >= 60
                          ? "text-blue-500"
                          : "text-amber-500"
                      } transition-all duration-1000 ease-out`}
                      fill="transparent"
                      strokeDasharray={326.7}
                      strokeDashoffset={326.7 - (326.7 * analysisResult.overallFitScore) / 100}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-3xl font-extrabold text-white tracking-tight">
                      {analysisResult.overallFitScore}%
                    </span>
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      Match Fit
                    </span>
                  </div>
                </div>

                <div className="mt-3 text-center">
                  <span className="text-[11px] font-semibold text-slate-400 flex items-center justify-center gap-1">
                    <Zap className="h-3 w-3 text-cyan-400" />
                    {analysisResult.modelUsed}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
            {[
              { id: "skills", label: "Skills & Gap Analysis", icon: CheckCircle2, count: analysisResult.matchedSkills.length },
              { id: "learn", label: "What to Learn Roadmap", icon: BookOpen, count: analysisResult.whatToLearn.length },
              { id: "experience", label: "Experience & Education Fit", icon: GraduationCap },
              { id: "pitch", label: "Application Pitch & Cover Letter", icon: FileText },
              { id: "interview", label: "Interview Prep Questions", icon: MessageSquare, count: analysisResult.interviewPrepQuestions.length }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/25 border border-blue-400/40"
                      : "text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-400"}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Skills & Gap Analysis */}
          {activeTab === "skills" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
              {/* Matched Skills */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Matched Profile Skills ({analysisResult.matchedSkills.length})
                  </h3>
                  <span className="text-[11px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    High Confidence
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {analysisResult.matchedSkills.map((sk, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-white block truncate">{sk.name}</span>
                        <span className="text-[10px] text-slate-400">Match rating</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {sk.confidence}/10
                      </span>
                    </div>
                  ))}
                </div>

                {/* Key Strengths Bullets */}
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Your Core Strengths for This Role</h4>
                  <ul className="space-y-1.5">
                    {analysisResult.keyStrengths.map((str, idx) => (
                      <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Missing Skills / Gaps */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    Identified Skill Gaps ({analysisResult.missingSkills.length})
                  </h3>
                  <span className="text-[11px] text-amber-400 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                    Actionable
                  </span>
                </div>

                {analysisResult.missingSkills.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-800 rounded-xl">
                    <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
                    <p className="text-sm font-bold text-white">Zero Missing Skills Detected!</p>
                    <p className="text-xs text-slate-400 mt-1">Your profile covers all explicitly highlighted tech requirements.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {analysisResult.missingSkills.map((gap, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{gap.name}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.2 rounded uppercase border ${
                              gap.importance === "critical"
                                ? "bg-red-500/10 text-red-400 border-red-500/20"
                                : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            }`}
                          >
                            {gap.importance}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{gap.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: What to Learn Roadmap */}
          {activeTab === "learn" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6 animate-fade-in">
              <div className="border-b border-slate-800 pb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-indigo-400" />
                  Targeted Learning Roadmap for this Position
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Master these concepts to bridge your skill gaps and ace technical interviews for {analysisResult.jobTitle}
                </p>
              </div>

              <div className="space-y-4">
                {analysisResult.whatToLearn.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800/90 hover:border-slate-700 transition-all space-y-3 group"
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="h-7 w-7 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 text-xs font-extrabold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
                          {step.skill}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800">
                          <Clock className="h-3 w-3 text-slate-500" />
                          Est. {step.estimatedTimeToLearn}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            step.priority === "High"
                              ? "bg-red-500/10 text-red-400 border-red-500/20"
                              : "bg-blue-500/10 text-blue-400 border-blue-500/20"
                          }`}
                        >
                          {step.priority} Priority
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed pl-10">
                      {step.description}
                    </p>

                    {step.suggestedTopics && step.suggestedTopics.length > 0 && (
                      <div className="pl-10 flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-1">
                          Key Topics:
                        </span>
                        {step.suggestedTopics.map((topic, tidx) => (
                          <span
                            key={tidx}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 font-mono"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: Experience & Education Fit */}
          {activeTab === "experience" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
              {/* Experience Verdict */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-emerald-400" />
                    Experience Evaluation
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      analysisResult.experienceAnalysis.isManageableStretch
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-red-500/10 text-red-400 border-red-500/20"
                    }`}
                  >
                    {analysisResult.experienceAnalysis.isManageableStretch ? "Manageable Stretch" : "Seniority Gap"}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Your Experience:</span>
                    <span className="font-bold text-white">{analysisResult.experienceAnalysis.candidateExperience}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Role Target:</span>
                    <span className="font-bold text-white">{analysisResult.experienceAnalysis.requiredExperience}</span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed pt-1">
                    {analysisResult.experienceAnalysis.gapDescription}
                  </p>

                  <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-1">
                    <span className="text-[11px] font-bold text-blue-300 uppercase tracking-wider block">
                      Recruiter Strategy
                    </span>
                    <p className="text-xs text-slate-300">
                      {analysisResult.experienceAnalysis.recommendation}
                    </p>
                  </div>
                </div>
              </div>

              {/* Education & Languages */}
              <div className="space-y-6">
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <div className="border-b border-slate-800 pb-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-purple-400" />
                      Academic & Credential Match
                    </h3>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p className="text-slate-400">
                      <strong className="text-slate-200">Your Education:</strong> {analysisResult.educationAnalysis.candidateEducation}
                    </p>
                    <p className="text-slate-400">
                      <strong className="text-slate-200">Role Requirement:</strong> {analysisResult.educationAnalysis.requiredEducation}
                    </p>
                    <p className="text-emerald-400 font-semibold pt-1">
                      {analysisResult.educationAnalysis.verdict}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
                  <h3 className="text-sm font-bold text-white">Languages & Communication</h3>
                  <div className="flex flex-wrap gap-2">
                    {analysisResult.languagesAnalysis.matchedLanguages.map((lang, idx) => (
                      <span key={idx} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        {lang}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400">{analysisResult.languagesAnalysis.note}</p>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Application Pitch & Cover Letter */}
          {activeTab === "pitch" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4 animate-fade-in">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="h-4 w-4 text-blue-400" />
                    Tailored Application Pitch
                  </h3>
                  <p className="text-xs text-slate-400">Personalized copy tailored to {analysisResult.company}'s requirements and your verified background</p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyPitch}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  {isCopied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                  <span>{isCopied ? "Copied!" : "Copy Pitch"}</span>
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 font-mono text-xs text-slate-200 whitespace-pre-line leading-relaxed">
                {analysisResult.tailoredApplicationPitch}
              </div>
            </div>
          )}

          {/* Tab 5: Interview Prep Questions */}
          {activeTab === "interview" && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6 animate-fade-in">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-purple-400" />
                  Targeted Interview Questions for this Opening
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Anticipate the technical and behavioral scrutiny for {analysisResult.jobTitle}
                </p>
              </div>

              <div className="space-y-4">
                {analysisResult.interviewPrepQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="text-xs font-bold text-white">
                        {idx + 1}. {q.question}
                      </h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20 shrink-0">
                        {q.category}
                      </span>
                    </div>

                    <div className="text-xs text-slate-400 space-y-1 pt-1">
                      <p>
                        <strong className="text-slate-300">Why recruiters ask this:</strong> {q.whyTheyAsk}
                      </p>
                      <p className="text-slate-300 bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                        <strong className="text-cyan-400">Tactical Strategy:</strong> {q.howToAnswer}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Embedded Interactive AI Career Coach Chatbot */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-cyan-600 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Personal Career Chatbot
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Live Context
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Ask anything about this role, your fit, interview coaching, or salary negotiation
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Prompt Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                "Am I qualified to apply for this job?",
                "What are my biggest red flags or gaps for this role?",
                "Draft a cold LinkedIn message to the hiring manager",
                "Give me 3 technical interview questions for this role"
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSendingChat}
                  onClick={() => handleSendChat(chip)}
                  className="text-xs px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-blue-600/20 text-slate-300 hover:text-blue-300 border border-slate-800 hover:border-blue-500/40 transition-all cursor-pointer disabled:opacity-50"
                >
                  💬 {chip}
                </button>
              ))}
            </div>

            {/* Chat History Box */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-4 max-h-[420px] overflow-y-auto">
              {chatMessages.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs">
                  Ask your first question about this opportunity above!
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3 ${
                      msg.role === "user" ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    <div
                      className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                        msg.role === "user"
                          ? "bg-blue-600 text-white"
                          : "bg-slate-800 text-cyan-400 border border-slate-700"
                      }`}
                    >
                      {msg.role === "user" ? "You" : <Bot className="h-4 w-4" />}
                    </div>

                    <div
                      className={`p-3.5 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                        msg.role === "user"
                          ? "bg-blue-600 text-white rounded-tr-none"
                          : "bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none whitespace-pre-line"
                      }`}
                    >
                      {msg.content}
                      {msg.model && (
                        <div className="mt-2 pt-1 border-t border-slate-800 text-[10px] text-slate-500 flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-cyan-400" />
                          <span>{msg.model}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {isSendingChat && (
                <div className="flex items-center gap-2 text-xs text-slate-400 animate-pulse pl-10">
                  <div className="h-2 w-2 rounded-full bg-blue-500" />
                  <div className="h-2 w-2 rounded-full bg-blue-400" />
                  <div className="h-2 w-2 rounded-full bg-blue-300" />
                  <span className="text-[11px]">AI Advisor is thinking...</span>
                </div>
              )}
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask your career coach a question about this job opening..."
                className="flex-1 px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
              />
              <button
                type="submit"
                disabled={isSendingChat || !chatInput.trim()}
                className="p-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20 transition-all disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
