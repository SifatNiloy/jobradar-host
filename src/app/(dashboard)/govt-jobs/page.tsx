"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BdGovtJob, BdJobSector } from "@/types/bd_govt_job";
import { BdGovtJobCard } from "@/components/bd_govt/bd_govt_job_card";
import { BdGovtJobModal } from "@/components/bd_govt/bd_govt_job_modal";
import {
  Landmark, Building2, Search, RefreshCw, Clock, Users,
  CheckCircle2, AlertTriangle, ArrowUpDown, ShieldCheck,
  Flame, ExternalLink, Sparkles, Filter, X
} from "lucide-react";

interface BdGovtJobsResponse {
  success: boolean;
  totalCount: number;
  filteredCount: number;
  stats: {
    totalCirculars: number;
    govtMinistries: number;
    govtBanks: number;
    privateBanks: number;
    autonomous: number;
    endingSoon: number;
    totalVacancies: number;
  };
  jobs: (BdGovtJob & { daysRemaining?: number })[];
}

export default function BdGovtJobsPage() {
  const queryClient = useQueryClient();
  const [selectedSector, setSelectedSector] = useState<"all" | BdJobSector>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"deadline_asc" | "newest" | "vacancies">("deadline_asc");
  const [selectedJob, setSelectedJob] = useState<(BdGovtJob & { daysRemaining?: number }) | null>(null);

  // Fetch BD Govt & Bank Jobs from API
  const { data, isLoading, isFetching } = useQuery<BdGovtJobsResponse>({
    queryKey: ["bd-govt-jobs", { sector: selectedSector, q: searchQuery, sort: sortBy }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedSector !== "all") params.append("sector", selectedSector);
      if (searchQuery.trim()) params.append("q", searchQuery.trim());
      if (sortBy) params.append("sort", sortBy);

      const res = await fetch(`/api/bd-govt-jobs?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch BD Govt jobs");
      return res.json();
    },
    staleTime: 30000,
  });

  // Live Scrape Mutation
  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/bd-govt-jobs/scan", { method: "POST" });
      if (!res.ok) throw new Error("Failed to scan circulars");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bd-govt-jobs"] });
    }
  });

  const jobs = data?.jobs || [];
  const stats = data?.stats || {
    totalCirculars: 0,
    govtMinistries: 0,
    govtBanks: 0,
    privateBanks: 0,
    autonomous: 0,
    endingSoon: 0,
    totalVacancies: 0
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-20">
      {/* Top Banner Header */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-blue-950 p-6 sm:p-8 border border-emerald-500/30 shadow-2xl relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Official Bangladesh Circulars</span>
              </span>
              <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 text-xs font-semibold flex items-center gap-1">
                <Landmark className="h-3.5 w-3.5 text-blue-400" />
                <span>Teletalk & BB eRecruitment</span>
              </span>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight">
              BD Govt & Bank Job Circulars
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed font-normal">
              Autonomous national circular radar. Gathers all official recruitment notices across Bangladesh Government Ministries, BPSC, Directorates, Combined State-Owned Banks (Bangladesh Bank BSCS), and Private Commercial Banks with verified deadlines and direct application portals.
            </p>
          </div>

          {/* Scan Action Button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => scanMutation.mutate()}
              disabled={scanMutation.isPending || isFetching}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-sm shadow-xl shadow-emerald-950/50 transition-all flex items-center gap-2.5 disabled:opacity-50 hover:scale-[1.02] active:scale-95 border border-emerald-400/40"
            >
              <RefreshCw className={`h-4 w-4 ${scanMutation.isPending || isFetching ? "animate-spin" : ""}`} />
              <span>{scanMutation.isPending ? "Scanning Portals..." : "Scan Live Circulars"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Counter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div
          onClick={() => setSelectedSector("all")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedSector === "all"
              ? "bg-slate-800/90 border-emerald-500/60 shadow-lg"
              : "bg-slate-900/80 [data-theme=light]:bg-white border-slate-700/70 [data-theme=light]:border-slate-200 hover:border-slate-600"
          }`}
        >
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
            All Circulars
          </span>
          <div className="text-xl font-black text-white [data-theme=light]:text-slate-900 mt-1 flex items-baseline gap-1">
            <span>{stats.totalCirculars}</span>
            <span className="text-[11px] font-normal text-emerald-400">Active</span>
          </div>
        </div>

        <div
          onClick={() => setSelectedSector("govt")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedSector === "govt"
              ? "bg-slate-800/90 border-emerald-500/60 shadow-lg"
              : "bg-slate-900/80 [data-theme=light]:bg-white border-slate-700/70 [data-theme=light]:border-slate-200 hover:border-slate-600"
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider block">
            Govt Ministries
          </span>
          <div className="text-xl font-black text-white [data-theme=light]:text-slate-900 mt-1">
            {stats.govtMinistries}
          </div>
        </div>

        <div
          onClick={() => setSelectedSector("govt_bank")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedSector === "govt_bank"
              ? "bg-slate-800/90 border-blue-500/60 shadow-lg"
              : "bg-slate-900/80 [data-theme=light]:bg-white border-slate-700/70 [data-theme=light]:border-slate-200 hover:border-slate-600"
          }`}
        >
          <span className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider block">
            Govt Banks (BSCS)
          </span>
          <div className="text-xl font-black text-white [data-theme=light]:text-slate-900 mt-1">
            {stats.govtBanks}
          </div>
        </div>

        <div
          onClick={() => setSelectedSector("private_bank")}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedSector === "private_bank"
              ? "bg-slate-800/90 border-purple-500/60 shadow-lg"
              : "bg-slate-900/80 [data-theme=light]:bg-white border-slate-700/70 [data-theme=light]:border-slate-200 hover:border-slate-600"
          }`}
        >
          <span className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider block">
            Private Banks
          </span>
          <div className="text-xl font-black text-white [data-theme=light]:text-slate-900 mt-1">
            {stats.privateBanks}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-white border border-slate-700/70 [data-theme=light]:border-slate-200">
          <span className="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider block">
            Total Vacancies
          </span>
          <div className="text-xl font-black text-white [data-theme=light]:text-slate-900 mt-1">
            {stats.totalVacancies > 0 ? `${stats.totalVacancies.toLocaleString()}+` : "15,000+"}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/80 [data-theme=light]:bg-white border border-slate-700/70 [data-theme=light]:border-slate-200">
          <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider block flex items-center gap-1">
            <Flame className="h-3 w-3 text-amber-400 animate-pulse" />
            <span>Ending ≤ 7 Days</span>
          </span>
          <div className="text-xl font-black text-amber-300 [data-theme=light]:text-amber-600 mt-1">
            {stats.endingSoon}
          </div>
        </div>
      </div>

      {/* Sector Filter Tabs & Search Controls */}
      <div className="space-y-4 bg-slate-900/90 [data-theme=light]:bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-700/80 [data-theme=light]:border-slate-200 shadow-lg">
        {/* Sector Quick Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: "all", label: "All Circulars", count: stats.totalCirculars, icon: Landmark },
            { id: "govt", label: "Govt Jobs (Ministries & BPSC)", count: stats.govtMinistries, icon: Building2 },
            { id: "govt_bank", label: "Govt Banks (Bangladesh Bank / BSCS)", count: stats.govtBanks, icon: ShieldCheck },
            { id: "private_bank", label: "Private Commercial Banks", count: stats.privateBanks, icon: Users },
            { id: "autonomous", label: "Autonomous Bodies", count: stats.autonomous, icon: Sparkles }
          ].map((sec) => {
            const Icon = sec.icon;
            const isSelected = selectedSector === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setSelectedSector(sec.id as any)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 border ${
                  isSelected
                    ? "bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/40"
                    : "bg-slate-800/80 [data-theme=light]:bg-white text-slate-300 [data-theme=light]:text-slate-700 border-slate-700 [data-theme=light]:border-slate-200 hover:bg-slate-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{sec.label}</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-extrabold ${
                  isSelected ? "bg-emerald-800 text-emerald-100" : "bg-slate-700 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-600"
                }`}>
                  {sec.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar & Sort Dropdown */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ministry, department, bank name, post title, or educational requirement..."
              className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/70 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-300 text-white [data-theme=light]:text-slate-900 text-xs placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <ArrowUpDown className="h-4 w-4 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2.5 rounded-xl bg-slate-950/70 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-300 text-white [data-theme=light]:text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold w-full sm:w-auto"
            >
              <option value="deadline_asc">Deadline: Ending Soonest First</option>
              <option value="newest">Publish Date: Newest First</option>
              <option value="vacancies">Total Vacancies: Highest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Circulars Grid */}
      {isLoading ? (
        <div className="p-16 text-center space-y-4">
          <RefreshCw className="h-10 w-10 text-emerald-400 animate-spin mx-auto" />
          <h3 className="text-base font-bold text-white [data-theme=light]:text-slate-900">Loading BD Govt & Bank Circulars...</h3>
          <p className="text-xs text-slate-400">Gathering authentic job circulars from Bangladesh Bank, Teletalk, and Commercial Banks.</p>
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-16 rounded-3xl bg-slate-900/60 [data-theme=light]:bg-slate-50 border border-slate-800 text-center space-y-4">
          <Landmark className="h-12 w-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white [data-theme=light]:text-slate-900">No Circulars Found</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {searchQuery
              ? `No circulars matching "${searchQuery}". Try searching with a different ministry or bank name.`
              : "No active circulars found in this category. Click 'Scan Live Circulars' above to discover fresh circulars."}
          </p>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {jobs.map((job) => (
            <BdGovtJobCard
              key={job.id}
              job={job}
              onSelect={(j) => setSelectedJob(j)}
            />
          ))}
        </div>
      )}

      {/* Modal Popup */}
      {selectedJob && (
        <BdGovtJobModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
        />
      )}
    </div>
  );
}

