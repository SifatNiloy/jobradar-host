"use client";

import { BdGovtJob } from "@/types/bd_govt_job";
import { resolveGovtJobUrls } from "@/lib/bd_govt_urls";
import {
  Landmark, Building2, Calendar, Clock, DollarSign,
  GraduationCap, ExternalLink, ArrowRight, ShieldCheck,
  CheckCircle2, AlertTriangle, Users
} from "lucide-react";

interface BdGovtJobCardProps {
  job: BdGovtJob & { daysRemaining?: number };
  onSelect: (job: BdGovtJob & { daysRemaining?: number }) => void;
}

export function BdGovtJobCard({ job, onSelect }: BdGovtJobCardProps) {
  const daysRemaining = job.daysRemaining ?? 15;
  const isUrgent = daysRemaining > 0 && daysRemaining <= 5;
  const isExpired = daysRemaining < 0;

  const getSectorStyle = () => {
    switch (job.sector) {
      case "govt":
        return {
          badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
          iconColor: "text-emerald-400",
          label: "Govt Ministry / Directorate"
        };
      case "govt_bank":
        return {
          badge: "bg-blue-500/15 text-blue-300 border-blue-500/30",
          iconColor: "text-blue-400",
          label: "State-Owned Bank (BSCS)"
        };
      case "private_bank":
        return {
          badge: "bg-purple-500/15 text-purple-300 border-purple-500/30",
          iconColor: "text-purple-400",
          label: "Private Commercial Bank"
        };
      case "autonomous":
      default:
        return {
          badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
          iconColor: "text-amber-400",
          label: "Autonomous Public Body"
        };
    }
  };

  const style = getSectorStyle();

  const { applyUrl } = resolveGovtJobUrls(job);

  return (
    <div className="group rounded-3xl bg-slate-900/90 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-200/90 hover:border-emerald-500/50 [data-theme=light]:hover:border-emerald-400 p-5 sm:p-6 shadow-xl hover:shadow-2xl hover:shadow-emerald-950/20 transition-all flex flex-col justify-between relative overflow-hidden backdrop-blur-sm">
      {/* Top Sector Indicator Line */}
      <div className={`absolute top-0 left-0 right-0 h-1 ${
        job.sector === "govt" ? "bg-emerald-500" : job.sector === "govt_bank" ? "bg-blue-500" : "bg-purple-500"
      }`} />

      <div className="space-y-4">
        {/* Top Badges Header */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${style.badge} flex items-center gap-1`}>
              <Landmark className="h-3 w-3" />
              <span>{style.label}</span>
            </span>

            {job.featured && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                ★ FEATURED CIRCULAR
              </span>
            )}
          </div>

          {/* Deadline Countdown Pill */}
          <div className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1 shrink-0 ${
            isExpired
              ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
              : isUrgent
              ? "bg-amber-500/20 text-amber-300 border-amber-400/40 animate-pulse"
              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
          }`}>
            <Clock className="h-3 w-3" />
            <span>
              {isExpired
                ? "Expired"
                : daysRemaining === 0
                ? "Ends Today!"
                : `${daysRemaining}d left`}
            </span>
          </div>
        </div>

        {/* Title & Organization */}
        <div>
          <h3
            onClick={() => onSelect(job)}
            className="text-base sm:text-lg font-black text-white [data-theme=light]:text-slate-900 group-hover:text-emerald-400 [data-theme=light]:group-hover:text-emerald-600 transition-colors cursor-pointer leading-snug line-clamp-2"
          >
            {job.title}
          </h3>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 [data-theme=light]:text-slate-600 mt-1.5">
            <Building2 className={`h-3.5 w-3.5 ${style.iconColor} shrink-0`} />
            <span className="truncate">{job.organization}</span>
          </div>
          {job.organizationBn && (
            <p className="text-[11px] text-slate-400 [data-theme=light]:text-slate-500 truncate mt-0.5 font-normal">
              {job.organizationBn}
            </p>
          )}
        </div>

        {/* Key Metrics Chips */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Total Posts
            </span>
            <span className="text-xs font-black text-white [data-theme=light]:text-slate-900 mt-0.5 flex items-center gap-1">
              <Users className="h-3 w-3 text-cyan-400" />
              <span className="truncate">{job.vacancyCount || "Multiple"}</span>
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Scale / Grade
            </span>
            <span className="text-xs font-black text-white [data-theme=light]:text-slate-900 mt-0.5 flex items-center gap-1">
              <DollarSign className="h-3 w-3 text-emerald-400" />
              <span className="truncate" title={job.gradeOrSalary}>{job.gradeOrSalary || "Pay Scale"}</span>
            </span>
          </div>
        </div>

        {/* Education Preview Snippet */}
        {job.educationRequirement && (
          <div className="flex items-start gap-1.5 text-[11px] text-slate-400 [data-theme=light]:text-slate-600 line-clamp-2 pt-1">
            <GraduationCap className="h-3.5 w-3.5 text-blue-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{job.educationRequirement}</span>
          </div>
        )}
      </div>

      {/* Card Action Footer */}
      <div className="pt-5 mt-4 border-t border-slate-800 [data-theme=light]:border-slate-200 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 font-medium truncate">
          Deadline: <strong className="text-slate-200 [data-theme=light]:text-slate-800 font-bold">{job.deadline}</strong>
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onSelect(job)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 [data-theme=light]:bg-slate-100 [data-theme=light]:hover:bg-slate-200 text-slate-200 [data-theme=light]:text-slate-800 text-xs font-semibold border border-slate-700 [data-theme=light]:border-slate-300 transition-colors"
          >
            Details
          </button>

          <a
            href={applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={`Apply online at ${applyUrl}`}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition-all flex items-center gap-1 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span>Apply</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

