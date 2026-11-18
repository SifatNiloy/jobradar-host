"use client";

import { useState } from "react";
import { DirectJob } from "@/types/direct_job";
import {
  ExternalLink, Clock, Building2, MapPin, Sparkles,
  Mail, Check, DollarSign, MessageSquare, Globe,
  ArrowUpRight, BookOpen, School, GraduationCap
} from "lucide-react";

interface DirectJobCardProps {
  job: DirectJob;
  onSelect: (job: DirectJob) => void;
}

export function DirectJobCard({ job, onSelect }: DirectJobCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (job.contactEmail) {
      navigator.clipboard.writeText(job.contactEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getSourceBadge = () => {
    switch (job.sourceType) {
      case "facebook_group":
        return {
          bg: "bg-blue-500/15 text-blue-400 [data-theme=light]:text-blue-700 border-blue-500/30",
          icon: MessageSquare,
          label: "Facebook Group Post",
        };
      case "facebook_page":
        return {
          bg: "bg-indigo-500/15 text-indigo-400 [data-theme=light]:text-indigo-700 border-indigo-500/30",
          icon: Globe,
          label: "Facebook Page",
        };
      case "linkedin_post":
        return {
          bg: "bg-sky-500/15 text-sky-400 [data-theme=light]:text-sky-700 border-sky-500/30",
          icon: ArrowUpRight,
          label: "LinkedIn Post",
        };
      case "direct_portal":
      default:
        return {
          bg: "bg-emerald-500/15 text-emerald-400 [data-theme=light]:text-emerald-700 border-emerald-500/30",
          icon: Building2,
          label: "Official Career Portal",
        };
    }
  };

  const getRecencyStyle = () => {
    const days = job.postedDaysAgo ?? 1;
    if (days === 0) {
      return "bg-emerald-500/15 text-emerald-300 [data-theme=light]:text-emerald-800 border-emerald-500/40 animate-pulse";
    }
    if (days <= 2) {
      return "bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border-teal-500/30";
    }
    return "bg-cyan-500/15 text-cyan-300 [data-theme=light]:text-cyan-800 border-cyan-500/30";
  };

  const getTeachingMediumBadge = () => {
    if (!job.teachingMedium) return null;
    switch (job.teachingMedium) {
      case "bangla_medium":
        return {
          bg: "bg-amber-500/15 text-amber-300 [data-theme=light]:text-amber-800 border-amber-500/30",
          label: "Bangla Medium (NCTB)",
          icon: School,
        };
      case "english_medium":
        return {
          bg: "bg-sky-500/15 text-sky-300 [data-theme=light]:text-sky-800 border-sky-500/30",
          label: "English Medium (Cambridge)",
          icon: Globe,
        };
      case "english_version":
        return {
          bg: "bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border-teal-500/30",
          label: "English Version (NCTB)",
          icon: BookOpen,
        };
      default:
        return null;
    }
  };

  const getTeachingLevelBadge = () => {
    if (!job.teachingLevel) return null;
    switch (job.teachingLevel) {
      case "college":
        return "College (HSC)";
      case "school":
        return "School Section";
      case "university":
        return "University Faculty";
      case "edtech":
        return "EdTech Instructor";
      default:
        return null;
    }
  };

  const sourceMeta = getSourceBadge();
  const SourceIcon = sourceMeta.icon;
  const mediumMeta = getTeachingMediumBadge();
  const levelLabel = getTeachingLevelBadge();

  return (
    <div
      onClick={() => onSelect(job)}
      className="group rounded-3xl bg-slate-900/90 [data-theme=light]:bg-white border border-slate-800 [data-theme=light]:border-slate-200/90 hover:border-teal-500/40 [data-theme=light]:hover:border-teal-500 p-5 sm:p-6 shadow-xl hover:shadow-2xl hover:shadow-teal-950/20 transition-all flex flex-col justify-between relative overflow-hidden backdrop-blur-sm cursor-pointer"
    >
      {/* Top Accent Strip - Fresh & relaxing colors */}
      <div
        className={`absolute top-0 left-0 right-0 h-1 ${
          job.category === "teaching_academic"
            ? "bg-amber-500"
            : job.category === "banking_finance"
            ? "bg-sky-500"
            : job.category === "communication_pr"
            ? "bg-indigo-400"
            : "bg-teal-500"
        }`}
      />

      <div className="space-y-3.5">
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${sourceMeta.bg} flex items-center gap-1`}>
              <SourceIcon className="h-3 w-3" />
              <span>{sourceMeta.label}</span>
            </span>

            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800/80 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border border-slate-700/80 [data-theme=light]:border-slate-200">
              {job.categoryLabel}
            </span>
          </div>

          {/* Recency Badge (Strictly max 5 days) */}
          <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1 shrink-0 ${getRecencyStyle()}`}>
            <Clock className="h-3 w-3" />
            <span>{job.postedAgo || `${job.postedDaysAgo}d ago`}</span>
          </div>
        </div>

        {/* Title & Organization */}
        <div>
          <h3 className="text-base sm:text-lg font-black text-white [data-theme=light]:text-slate-900 group-hover:text-teal-300 [data-theme=light]:group-hover:text-teal-700 transition-colors leading-snug line-clamp-2">
            {job.title}
          </h3>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 [data-theme=light]:text-slate-600 mt-1">
            <Building2 className="h-3.5 w-3.5 text-teal-400 shrink-0" />
            <span className="truncate">{job.company}</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
            <MapPin className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="truncate">{job.location}</span>
          </div>
        </div>

        {/* School & College Teaching Badges (Bangla Medium vs English Medium vs English Version) */}
        {(mediumMeta || levelLabel || job.subject) && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {mediumMeta && (
              <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black border ${mediumMeta.bg} flex items-center gap-1 shadow-sm`}>
                <mediumMeta.icon className="h-3 w-3 shrink-0" />
                <span>{mediumMeta.label}</span>
              </span>
            )}
            {levelLabel && (
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 text-amber-300 [data-theme=light]:text-amber-800 border border-amber-500/25 flex items-center gap-1">
                <GraduationCap className="h-3 w-3 shrink-0" />
                <span>{levelLabel}</span>
              </span>
            )}
            {job.subject && (
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-teal-500/10 text-teal-300 [data-theme=light]:text-teal-800 border border-teal-500/25">
                Subject: {job.subject}
              </span>
            )}
          </div>
        )}

        {/* Suitability Badge - Relaxing Fresh Palette */}
        <div className="p-2.5 rounded-2xl bg-gradient-to-r from-teal-950/30 to-emerald-950/30 [data-theme=light]:from-teal-50 [data-theme=light]:to-emerald-50 border border-teal-500/25 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-teal-300 [data-theme=light]:text-teal-800">
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-teal-400" />
              <span>Tailored For Your Profile</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-200 [data-theme=light]:text-teal-900 text-[11px] font-black border border-teal-500/30">
              {job.suitabilityScore}% Match
            </span>
          </div>
          <p className="text-[11px] text-slate-300 [data-theme=light]:text-slate-700 leading-snug line-clamp-2">
            {job.suitabilityReason}
          </p>
        </div>

        {/* Post Snippet */}
        <div className="p-3 rounded-2xl bg-slate-800/40 [data-theme=light]:bg-slate-50 border border-slate-700/50 [data-theme=light]:border-slate-200 text-xs text-slate-300 [data-theme=light]:text-slate-600 line-clamp-3 leading-relaxed">
          {job.postSnippet}
        </div>

        {/* Salary / Key Facts */}
        <div className="flex items-center justify-between text-xs text-slate-300 [data-theme=light]:text-slate-700 pt-1 flex-wrap gap-2">
          {job.salaryOrPay && (
            <div className="flex items-center gap-1 font-semibold text-emerald-400 [data-theme=light]:text-emerald-700">
              <DollarSign className="h-3.5 w-3.5 shrink-0" />
              <span>{job.salaryOrPay}</span>
            </div>
          )}

          {job.experienceRequired && (
            <div className="text-[11px] text-slate-400">
              Exp: {job.experienceRequired}
            </div>
          )}
        </div>
      </div>

      {/* Card Action Footer */}
      <div className="pt-4 mt-4 border-t border-slate-800 [data-theme=light]:border-slate-200 flex items-center justify-between gap-2">
        {/* Contact Email Quick Copy */}
        {job.contactEmail ? (
          <button
            onClick={handleCopyEmail}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 [data-theme=light]:bg-slate-100 text-[11px] font-semibold text-slate-300 [data-theme=light]:text-slate-700 border border-slate-700 [data-theme=light]:border-slate-300 flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
            title={`Copy HR Email: ${job.contactEmail}`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-400 font-bold">Email Copied!</span>
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5 text-teal-400" />
                <span className="truncate max-w-[130px]">{job.contactEmail}</span>
              </>
            )}
          </button>
        ) : (
          <span className="text-[11px] text-slate-400 truncate">
            {job.sourceName}
          </span>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSelect(job);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 [data-theme=light]:bg-slate-100 text-slate-200 [data-theme=light]:text-slate-800 text-xs font-semibold border border-slate-700 [data-theme=light]:border-slate-300 transition-colors cursor-pointer"
          >
            Details
          </button>

          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title={`Open original post: ${job.sourceUrl}`}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold text-xs shadow-md shadow-teal-700/20 transition-all flex items-center gap-1 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span>Open Post</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

// Backward-compat alias
export const AggressiveJobCard = DirectJobCard;

