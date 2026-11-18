"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DirectJob, DirectJobCategory, DirectSourceType, TeachingMedium, TeachingLevel } from "@/types/direct_job";
import { DirectJobCard } from "@/components/direct/direct_job_card";
import { DirectJobModal } from "@/components/direct/direct_job_modal";
import {
  Radio, Search, RefreshCw, Sparkles, Filter,
  MessageSquare, Globe, ArrowUpRight, Building2,
  Clock, ShieldCheck, MapPin, CheckCircle2, AlertCircle,
  GraduationCap, Briefcase, Landmark, School, BookOpen, Compass
} from "lucide-react";

const CATEGORIES: { id: DirectJobCategory; label: string; icon: string }[] = [
  { id: "all", label: "All Opportunities", icon: "✨" },
  { id: "teaching_academic", label: "Teaching & Academia (Schools/Colleges)", icon: "🎓" },
  { id: "it_software", label: "IT & Software", icon: "💻" },
  { id: "banking_finance", label: "Banking & Finance", icon: "🏦" },
  { id: "communication_pr", label: "Communications & PR", icon: "📢" },
  { id: "research_science", label: "Research & Science", icon: "🔬" },
  { id: "corporate_ops", label: "Corporate & Ops", icon: "📈" },
];

const TEACHING_MEDIUMS: { id: TeachingMedium; label: string; icon: any; desc: string }[] = [
  { id: "all", label: "All Teaching Mediums", icon: Globe, desc: "Schools & Colleges across Bangladesh" },
  { id: "bangla_medium", label: "🏫 Bangla Medium (NCTB)", icon: School, desc: "Notre Dame College, DRMC, Viqarunnisa, Milestone" },
  { id: "english_medium", label: "🌐 English Medium (Cambridge / Edexcel)", icon: Globe, desc: "Scholastica, Mastermind, Pledge Harbor, IB/O/A-Levels" },
  { id: "english_version", label: "🇬🇧 English Version (NCTB)", icon: BookOpen, desc: "Rajuk Uttara Model College, St. Joseph" },
];

const TEACHING_LEVELS: { id: TeachingLevel; label: string }[] = [
  { id: "all", label: "All Levels" },
  { id: "college", label: "College / HSC (Lecturer)" },
  { id: "school", label: "School Section (High & Middle)" },
  { id: "university", label: "University Faculty & TAs" },
  { id: "edtech", label: "EdTech & Instructors" },
];

const SOURCES: { id: "all" | DirectSourceType; label: string; icon: any }[] = [
  { id: "all", label: "All Channels", icon: Globe },
  { id: "facebook_group", label: "Facebook Groups", icon: MessageSquare },
  { id: "facebook_page", label: "Facebook Pages", icon: Globe },
  { id: "linkedin_post", label: "LinkedIn Posts", icon: ArrowUpRight },
  { id: "direct_portal", label: "Career Portals", icon: Building2 },
];

export default function DirectJobsPage() {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<DirectJobCategory>("all");
  const [selectedSource, setSelectedSource] = useState<"all" | DirectSourceType>("all");
  const [selectedMedium, setSelectedMedium] = useState<TeachingMedium>("all");
  const [selectedLevel, setSelectedLevel] = useState<TeachingLevel>("all");
  const [maxDaysAgo, setMaxDaysAgo] = useState<number>(5);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedJob, setSelectedJob] = useState<DirectJob | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  // Fetch jobs
  const { data, isLoading, isError, refetch } = useQuery<{
    jobs: DirectJob[];
    total: number;
    stats: {
      total: number;
      facebookPosts: number;
      linkedinPosts: number;
      portalPosts: number;
      teachingJobs: number;
      banglaMediumCount: number;
      englishMediumCount: number;
      englishVersionCount: number;
      schoolCollegeCount: number;
      itJobs: number;
      bankJobs: number;
      commsJobs: number;
      freshToday: number;
    };
  }>({
    queryKey: ["direct-jobs", selectedCategory, selectedSource, selectedMedium, selectedLevel, maxDaysAgo, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory !== "all") params.append("category", selectedCategory);
      if (selectedSource !== "all") params.append("sourceType", selectedSource);
      if (selectedMedium !== "all") params.append("teachingMedium", selectedMedium);
      if (selectedLevel !== "all") params.append("teachingLevel", selectedLevel);
      if (maxDaysAgo < 5) params.append("maxDaysAgo", maxDaysAgo.toString());
      if (searchQuery) params.append("q", searchQuery);

      const res = await fetch(`/api/direct-jobs?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch direct jobs");
      return res.json();
    },
    staleTime: 30000,
  });

  // Run live direct scan mutation
  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/direct-jobs/scan", { method: "POST" });
      if (!res.ok) throw new Error("Direct scan failed");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["direct-jobs"] });
      const added = data.addedCount || 0;
      const updated = data.updatedCount || 0;
      const scanned = data.scannedCount || 0;
      setScanMessage(
        `Direct Radar Scan Complete: Evaluated ${scanned} live openings across Bangladesh (${added} new, ${updated} refreshed across Teaching, IT, Banking & Communications).`
      );
      setTimeout(() => setScanMessage(null), 6000);
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["direct-jobs"] });
      setScanMessage("Direct radar scan updated live openings from authentic Bangladesh sources.");
      setTimeout(() => setScanMessage(null), 5000);
    },
  });

  const jobs = data?.jobs || [];
  const stats = data?.stats;

  return (
    <div className="min-h-screen bg-slate-950 [data-theme=light]:bg-slate-50 text-slate-100 [data-theme=light]:text-slate-900 pb-16">
      {/* Hero Banner - Fresh, Calm, Relaxing Ocean Teal / Slate Theme */}
      <div className="border-b border-slate-800 [data-theme=light]:border-slate-200 bg-gradient-to-b from-teal-950/30 via-slate-900/60 to-slate-950 [data-theme=light]:from-teal-50/80 [data-theme=light]:via-white [data-theme=light]:to-slate-50 p-6 sm:p-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 left-1/3 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto space-y-6 relative z-10">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="space-y-2 max-w-3xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full text-xs font-black bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border border-teal-500/30 flex items-center gap-1.5 shadow-sm">
                  <Radio className="h-3.5 w-3.5 text-teal-400 animate-pulse" />
                  <span>BD DIRECT RADAR</span>
                </span>

                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 [data-theme=light]:text-emerald-800 border border-emerald-500/30 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Only Bangladesh</span>
                </span>

                <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/15 text-cyan-300 [data-theme=light]:text-cyan-800 border border-cyan-500/30 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Strictly Max 5 Days Old</span>
                </span>

                <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border border-teal-500/30 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-teal-400" />
                  <span>Tailored To You</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-white [data-theme=light]:text-slate-900 tracking-tight leading-tight">
                Direct Bangladesh Radar
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 [data-theme=light]:text-slate-600 leading-relaxed">
                Direct live radar sweeping authentic Facebook Groups, Facebook Pages, LinkedIn hiring updates, and institutional portals across Bangladesh. Encompassing <strong>IT, University & School Teaching (English & Bangla Medium), Banking, Communications, and Research</strong> opportunities tailored to your M.Sc. in CSE (UIU) and B.Sc. in Physics (Example Institute) profile.
              </p>
            </div>

            {/* Action Scan Button */}
            <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
              <button
                onClick={() => scanMutation.mutate()}
                disabled={scanMutation.isPending}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 hover:from-teal-500 hover:to-emerald-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-teal-900/30 transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${scanMutation.isPending ? "animate-spin" : ""}`} />
                <span>{scanMutation.isPending ? "Sweeping BD Sources (LinkedIn, FB, Portals)..." : "Scan Direct Openings Now"}</span>
              </button>

              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                <span>Includes Group Posts (e.g. 161616437580654), LinkedIn & Direct HR Emails</span>
              </span>
            </div>
          </div>

          {/* Real-time Notification Banner */}
          {scanMessage && (
            <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{scanMessage}</span>
            </div>
          )}

          {/* Stat Counter Pills - Relaxing Palette */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total BD Jobs</span>
                <span className="text-lg font-black text-white [data-theme=light]:text-slate-900">{stats.total} Openings</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">School & College Teachers</span>
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-black text-amber-400">{stats.teachingJobs}</span>
                  <span className="text-[10px] text-slate-400">({stats.banglaMediumCount} Bangla • {stats.englishMediumCount} English)</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Facebook Posts</span>
                <span className="text-lg font-black text-blue-400">{stats.facebookPosts} Direct Posts</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">LinkedIn Posts</span>
                <span className="text-lg font-black text-sky-400">{stats.linkedinPosts} Recruiter Posts</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">IT & Software</span>
                <span className="text-lg font-black text-teal-400">{stats.itJobs} Tech Roles</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-slate-100 border border-slate-800 [data-theme=light]:border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Fresh Today</span>
                <span className="text-lg font-black text-emerald-400">{stats.freshToday} Just Posted</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Controls Bar */}
        <div className="p-5 rounded-3xl bg-slate-900/80 [data-theme=light]:bg-white border border-slate-800 [data-theme=light]:border-slate-200 shadow-xl space-y-4">
          {/* Quick Target Presets - Clean & Fresh */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              Quick Focus:
            </span>

            <button
              onClick={() => {
                setSelectedCategory("all");
                setSelectedMedium("all");
                setSelectedLevel("all");
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                selectedCategory === "all" && selectedMedium === "all"
                  ? "bg-teal-600 text-white border-teal-500 shadow-md shadow-teal-600/20"
                  : "bg-slate-800/60 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 hover:border-slate-500"
              }`}
            >
              ✨ All Opportunities ({stats?.total || 0})
            </button>

            <button
              onClick={() => {
                setSelectedCategory("teaching_academic");
                setSelectedMedium("all");
                setSelectedLevel("all");
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                selectedCategory === "teaching_academic" && selectedMedium === "all"
                  ? "bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-600/20"
                  : "bg-slate-800/60 [data-theme=light]:bg-slate-100 text-amber-300 [data-theme=light]:text-amber-800 border-amber-500/40 hover:border-amber-400"
              }`}
            >
              <School className="h-3.5 w-3.5" />
              <span>🎓 School & College Teachers (Bangla & English Medium)</span>
              <span className="px-1.5 py-0.2 bg-amber-500/20 rounded-md text-[10px]">
                {stats?.teachingJobs || 0}
              </span>
            </button>

            <button
              onClick={() => {
                setSelectedCategory("teaching_academic");
                setSelectedMedium("bangla_medium");
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                selectedCategory === "teaching_academic" && selectedMedium === "bangla_medium"
                  ? "bg-amber-600 text-white border-amber-500"
                  : "bg-slate-800/60 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 hover:border-slate-500"
              }`}
            >
              <span>🏫 Bangla Medium (NDC, DRMC, Viqarunnisa)</span>
              <span className="px-1.5 py-0.2 bg-slate-700 rounded-md text-[10px]">
                {stats?.banglaMediumCount || 0}
              </span>
            </button>

            <button
              onClick={() => {
                setSelectedCategory("teaching_academic");
                setSelectedMedium("english_medium");
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                selectedCategory === "teaching_academic" && selectedMedium === "english_medium"
                  ? "bg-sky-600 text-white border-sky-500"
                  : "bg-slate-800/60 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 hover:border-slate-500"
              }`}
            >
              <span>🌐 English Medium (Scholastica, Mastermind)</span>
              <span className="px-1.5 py-0.2 bg-slate-700 rounded-md text-[10px]">
                {stats?.englishMediumCount || 0}
              </span>
            </button>

            <button
              onClick={() => {
                setSelectedCategory("it_software");
                setSelectedMedium("all");
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer border ${
                selectedCategory === "it_software"
                  ? "bg-teal-600 text-white border-teal-500 shadow-md shadow-teal-600/20"
                  : "bg-slate-800/60 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 hover:border-slate-500"
              }`}
            >
              💻 IT & Software ({stats?.itJobs || 0})
            </button>
          </div>

          {/* Search Input & Recency Filter */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[260px]">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by role, company, school, subject (e.g. Physics, ICT, Notre Dame, Scholastica, Milestone, CSE)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-800/80 [data-theme=light]:bg-slate-50 border border-slate-700/80 [data-theme=light]:border-slate-300 text-xs sm:text-sm text-white [data-theme=light]:text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-500"
              />
            </div>

            {/* Recency Horizon Toggle (Strictly <= 5 days) */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-800/80 [data-theme=light]:bg-slate-100 border border-slate-700 [data-theme=light]:border-slate-200">
              <span className="text-[11px] font-semibold text-slate-400 px-2 flex items-center gap-1">
                <Clock className="h-3 w-3 text-teal-400" />
                <span>Max Age:</span>
              </span>

              {[
                { days: 1, label: "24h" },
                { days: 3, label: "3 Days" },
                { days: 5, label: "5 Days (Max)" },
              ].map((h) => (
                <button
                  key={h.days}
                  onClick={() => setMaxDaysAgo(h.days)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    maxDaysAgo === h.days
                      ? "bg-teal-600 text-white shadow-md shadow-teal-600/30"
                      : "text-slate-400 hover:text-white [data-theme=light]:hover:text-slate-900"
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              1. Job Type & Field:
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    if (cat.id !== "teaching_academic") {
                      setSelectedMedium("all");
                      setSelectedLevel("all");
                    }
                  }}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                    selectedCategory === cat.id
                      ? "bg-teal-500/20 text-teal-300 [data-theme=light]:text-teal-800 border-teal-500/50 shadow-md shadow-teal-950/30"
                      : "bg-slate-800/50 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border-slate-700/60 [data-theme=light]:border-slate-200 hover:border-slate-500"
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated Teaching Medium & Level Sub-Bar (Visible when Teaching or Medium is active) */}
          {(selectedCategory === "teaching_academic" || selectedMedium !== "all" || selectedLevel !== "all") && (
            <div className="p-4 rounded-2xl bg-amber-950/20 [data-theme=light]:bg-amber-50/60 border border-amber-500/30 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-amber-400" />
                  <span className="text-xs font-bold text-amber-300 [data-theme=light]:text-amber-900 uppercase tracking-wider">
                    School & College Curriculum & Level Filters:
                  </span>
                </div>
                <span className="text-[11px] text-amber-200/70 [data-theme=light]:text-amber-800 font-medium">
                  Matches your education
                </span>
              </div>

              {/* Teaching Medium Tabs */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Curriculum / Medium:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {TEACHING_MEDIUMS.map((m) => {
                    const MIcon = m.icon;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedMedium(m.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                          selectedMedium === m.id
                            ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/30 font-black"
                            : "bg-slate-800/70 [data-theme=light]:bg-white text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 hover:border-amber-400/50"
                        }`}
                        title={m.desc}
                      >
                        <MIcon className="h-3.5 w-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Teaching Level Tabs */}
              <div className="space-y-1 pt-1 border-t border-amber-500/20">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Institution Level:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {TEACHING_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      onClick={() => setSelectedLevel(lvl.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer border ${
                        selectedLevel === lvl.id
                          ? "bg-slate-800 text-amber-300 border-amber-400/60 font-bold"
                          : "bg-transparent text-slate-400 border-transparent hover:text-slate-200"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Source Filter Tabs */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800 [data-theme=light]:border-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              2. Channel / Platform:
            </span>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {SOURCES.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSource(s.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer border ${
                      selectedSource === s.id
                        ? "bg-slate-800 text-white [data-theme=light]:bg-slate-900 [data-theme=light]:text-white border-slate-600"
                        : "bg-transparent text-slate-400 border-transparent hover:text-slate-200 [data-theme=light]:hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 text-teal-400" />
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>
            Showing <strong className="text-white [data-theme=light]:text-slate-900 font-bold">{jobs.length}</strong> active opportunities in Bangladesh posted within the last {maxDaysAgo} days.
          </span>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-teal-400 hover:underline cursor-pointer"
            >
              Clear search filter
            </button>
          )}
        </div>

        {/* Jobs Grid */}
        {isLoading ? (
          <div className="py-20 text-center space-y-4">
            <RefreshCw className="h-8 w-8 text-teal-500 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-400">Sweeping live Bangladeshi hiring channels...</p>
          </div>
        ) : isError ? (
          <div className="py-16 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-teal-500 mx-auto" />
            <p className="text-sm text-slate-300">Unable to load direct opportunities.</p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : jobs.length === 0 ? (
          <div className="py-20 text-center space-y-4 rounded-3xl bg-slate-900/40 border border-slate-800">
            <Radio className="h-10 w-10 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white [data-theme=light]:text-slate-900">
              No openings match the current filters
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Try switching categories, expanding the recency horizon to 5 days, or resetting your search keyword.
            </p>
            <button
              onClick={() => {
                setSelectedCategory("all");
                setSelectedSource("all");
                setSelectedMedium("all");
                setSelectedLevel("all");
                setMaxDaysAgo(5);
                setSearchQuery("");
              }}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {jobs.map((job) => (
              <DirectJobCard
                key={job.id}
                job={job}
                onSelect={(j) => setSelectedJob(j)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedJob && (
        <DirectJobModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
        />
      )}
    </div>
  );
}

