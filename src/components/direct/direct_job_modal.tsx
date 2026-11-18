"use client";

import { useEffect, useState } from "react";
import { DirectJob } from "@/types/direct_job";
import { FormattedJobContent } from "@/components/ui/formatted_job_content";
import {
  X, Building2, Calendar, Clock, DollarSign,
  GraduationCap, Briefcase, ExternalLink, Mail,
  Check, Share2, Sparkles, MapPin, MessageSquare,
  Globe, ShieldCheck, ArrowUpRight, Copy, School, BookOpen
} from "lucide-react";

interface DirectJobModalProps {
  job: DirectJob;
  onClose: () => void;
}

export function DirectJobModal({ job, onClose }: DirectJobModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleCopyEmail = () => {
    if (job.contactEmail) {
      navigator.clipboard.writeText(job.contactEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(job.sourceUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const getSourceIcon = () => {
    switch (job.sourceType) {
      case "facebook_group":
      case "facebook_page":
        return MessageSquare;
      case "linkedin_post":
        return ArrowUpRight;
      case "direct_portal":
      default:
        return Building2;
    }
  };

  const SourceIcon = getSourceIcon();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl rounded-3xl bg-slate-900 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-300 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col cursor-default"
      >
        {/* Header Ribbon - Fresh & Relaxing Teal / Ocean gradient */}
        <div className="p-6 border-b border-slate-700/80 [data-theme=light]:border-slate-200 bg-gradient-to-r from-teal-950/40 via-slate-900 to-emerald-950/40 [data-theme=light]:from-teal-50 [data-theme=light]:via-white [data-theme=light]:to-emerald-50 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800/80 [data-theme=light]:bg-slate-100 hover:bg-slate-700 [data-theme=light]:hover:bg-slate-200 text-slate-400 hover:text-white [data-theme=light]:hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border border-teal-500/30 flex items-center gap-1.5">
              <SourceIcon className="h-3.5 w-3.5" />
              <span>{job.sourceName}</span>
            </span>

            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border border-slate-700 [data-theme=light]:border-slate-200">
              {job.categoryLabel}
            </span>

            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 [data-theme=light]:text-emerald-800 border border-emerald-500/30 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              <span>Posted {job.postedAgo || `${job.postedDaysAgo}d ago`}</span>
            </span>

            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-teal-500/20 to-emerald-500/20 text-teal-300 [data-theme=light]:text-teal-800 border border-teal-500/30 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-teal-400" />
              <span>{job.suitabilityScore}% Profile Match</span>
            </span>

            {/* School & College Teaching Badges */}
            {job.teachingMedium && (
              <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold border flex items-center gap-1.5 ${
                job.teachingMedium === "bangla_medium"
                  ? "bg-amber-500/15 text-amber-300 [data-theme=light]:text-amber-800 border-amber-500/30"
                  : job.teachingMedium === "english_medium"
                  ? "bg-sky-500/15 text-sky-300 [data-theme=light]:text-sky-800 border-sky-500/30"
                  : "bg-teal-500/15 text-teal-300 [data-theme=light]:text-teal-800 border-teal-500/30"
              }`}>
                {job.teachingMedium === "bangla_medium" ? (
                  <>
                    <School className="h-3.5 w-3.5 text-amber-400" />
                    <span>Bangla Medium (NCTB)</span>
                  </>
                ) : job.teachingMedium === "english_medium" ? (
                  <>
                    <Globe className="h-3.5 w-3.5 text-sky-400" />
                    <span>English Medium (Cambridge / Edexcel)</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="h-3.5 w-3.5 text-teal-400" />
                    <span>English Version (NCTB)</span>
                  </>
                )}
              </span>
            )}

            {job.teachingLevel && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-300 [data-theme=light]:text-amber-800 border border-amber-500/25 flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {job.teachingLevel === "college"
                    ? "College (HSC Section)"
                    : job.teachingLevel === "school"
                    ? "School Section"
                    : job.teachingLevel === "university"
                    ? "University Faculty"
                    : "EdTech Platform"}
                </span>
              </span>
            )}

            {job.subject && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-300 [data-theme=light]:text-emerald-800 border border-emerald-500/25">
                Subject: {job.subject}
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white [data-theme=light]:text-slate-900 leading-tight">
            {job.title}
          </h2>

          <div className="flex items-center gap-2 text-sm font-semibold text-teal-400 [data-theme=light]:text-teal-700 mt-1.5 flex-wrap">
            <Building2 className="h-4 w-4 shrink-0" />
            <span>{job.company}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400 flex items-center gap-1 font-normal">
              <MapPin className="h-3.5 w-3.5 text-slate-500" />
              <span>{job.location}</span>
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-6 overflow-y-auto text-slate-300 [data-theme=light]:text-slate-700 text-sm">
          {/* Key Facts Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                <span>Salary / Pay</span>
              </div>
              <div className="text-sm font-bold text-white [data-theme=light]:text-slate-900 mt-1">
                {job.salaryOrPay || "Negotiable"}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-teal-400" />
                <span>Experience</span>
              </div>
              <div className="text-sm font-bold text-white [data-theme=light]:text-slate-900 mt-1">
                {job.experienceRequired || "Freshers / 0-2 yrs"}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                <span>Recency</span>
              </div>
              <div className="text-xs font-bold text-emerald-400 [data-theme=light]:text-emerald-700 mt-1">
                Posted {job.postedAgo} (Fresh)
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                <span>Deadline</span>
              </div>
              <div className="text-xs font-bold text-white [data-theme=light]:text-slate-900 mt-1">
                {job.deadline || "Apply Immediately"}
              </div>
            </div>
          </div>

          {/* AI Tailored Match Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-950/30 to-emerald-950/30 [data-theme=light]:from-teal-50 [data-theme=light]:to-emerald-50 border border-teal-500/30 space-y-1.5">
            <h4 className="font-bold text-teal-300 [data-theme=light]:text-teal-900 text-sm flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-400" />
              <span>Why This Job Is Highly Suitable For You</span>
            </h4>
            <p className="text-xs leading-relaxed text-slate-300 [data-theme=light]:text-slate-700">
              {job.suitabilityReason}
            </p>
          </div>

          {/* Complete Post Announcement */}
          <div className="space-y-3">
            <h4 className="font-bold text-white [data-theme=light]:text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <SourceIcon className="h-4 w-4 text-teal-400" />
              <span>Full Post Announcement & Circular Details</span>
            </h4>
            <div className="p-5 sm:p-6 rounded-2xl bg-slate-800/40 [data-theme=light]:bg-slate-50/90 border border-slate-700/70 [data-theme=light]:border-slate-200 shadow-inner">
              <FormattedJobContent content={job.postSnippet} accentColor="teal" />
            </div>
          </div>

          {/* Step-by-Step How To Apply Panel */}
          <div className="p-4 rounded-2xl bg-emerald-950/25 [data-theme=light]:bg-emerald-50 border border-emerald-500/30 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-300 [data-theme=light]:text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>How To Apply</span>
            </div>

            <p className="text-xs text-slate-300 [data-theme=light]:text-slate-700 leading-relaxed">
              {job.howToApply}
            </p>

            <div className="flex items-center gap-2 flex-wrap pt-1">
              {job.contactEmail && (
                <>
                  <button
                    onClick={handleCopyEmail}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-600 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Email Copied!</span>
                      </>
                    ) : (
                      <>
                        <Mail className="h-3.5 w-3.5 text-teal-400" />
                        <span>Copy HR Email ({job.contactEmail})</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`mailto:${job.contactEmail}?subject=Application for ${encodeURIComponent(job.title)} - Alex Morgan`}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Open Mail Client</span>
                  </a>
                </>
              )}

              {job.contactPhone && (
                <div className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs border border-slate-700">
                  Tel: <strong>{job.contactPhone}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Education & Tags */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
              <GraduationCap className="h-4 w-4 text-teal-400" />
              <span><strong>Required Education:</strong> {job.educationRequired || "B.Sc. / M.Sc. in STEM"}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {job.tags.map((t, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-medium bg-slate-800/80 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border border-slate-700/60 [data-theme=light]:border-slate-200"
                >
                  #{t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-700/80 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-slate-50 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <button
            onClick={handleCopyLink}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 [data-theme=light]:bg-slate-200 text-xs text-slate-300 [data-theme=light]:text-slate-700 font-semibold flex items-center gap-1.5 border border-slate-700 [data-theme=light]:border-slate-300 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-400">Post Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Post Link</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Close
            </button>

            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-teal-700/30 transition-all flex items-center gap-2 hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span>Open Original Circular / Post</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

// Backward-compat alias
export const AggressiveJobModal = DirectJobModal;

