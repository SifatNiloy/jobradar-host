"use client";

import { useEffect } from "react";
import { BdGovtJob } from "@/types/bd_govt_job";
import { resolveGovtJobUrls } from "@/lib/bd_govt_urls";
import { FormattedJobContent } from "@/components/ui/formatted_job_content";
import {
  X, Landmark, Building2, Calendar, Clock, DollarSign,
  GraduationCap, UserCheck, CreditCard, ExternalLink,
  FileText, ShieldCheck, MapPin, AlertCircle, Share2
} from "lucide-react";

interface BdGovtJobModalProps {
  job: BdGovtJob & { daysRemaining?: number };
  onClose: () => void;
}

export function BdGovtJobModal({ job, onClose }: BdGovtJobModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const daysRemaining = job.daysRemaining ?? 15;
  const isUrgent = daysRemaining > 0 && daysRemaining <= 5;
  const isExpired = daysRemaining < 0;

  // Resolve 100% verified authentic circular and apply URLs
  const { circularUrl, applyUrl, portalName } = resolveGovtJobUrls(job);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-fade-in overflow-y-auto cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl rounded-3xl bg-slate-900 [data-theme=light]:bg-white border border-slate-700/80 [data-theme=light]:border-slate-300 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col cursor-default"
      >
        {/* Header Ribbon */}
        <div className="p-6 border-b border-slate-700/80 [data-theme=light]:border-slate-200 bg-gradient-to-r from-emerald-950/50 via-slate-900 to-blue-950/40 [data-theme=light]:from-emerald-50 [data-theme=light]:via-white [data-theme=light]:to-blue-50 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800/80 [data-theme=light]:bg-slate-100 hover:bg-slate-700 [data-theme=light]:hover:bg-slate-200 text-slate-400 hover:text-white [data-theme=light]:hover:text-slate-900 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
              job.sector === "govt"
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : job.sector === "govt_bank"
                ? "bg-blue-500/15 text-blue-300 border-blue-500/30"
                : "bg-purple-500/15 text-purple-300 border-purple-500/30"
            }`}>
              {job.sector === "govt" ? "Government Organization" : job.sector === "govt_bank" ? "State-Owned Bank (BSCS)" : "Private Commercial Bank"}
            </span>

            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-800 [data-theme=light]:bg-slate-100 text-slate-300 [data-theme=light]:text-slate-700 border border-slate-700 [data-theme=light]:border-slate-200">
              {job.organizationType}
            </span>

            {job.sourcePortal && (
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                {job.sourcePortal}
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-white [data-theme=light]:text-slate-900 leading-tight">
            {job.title}
          </h2>

          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400 [data-theme=light]:text-emerald-700 mt-1">
            <Building2 className="h-4 w-4 shrink-0" />
            <span>{job.organization}</span>
            {job.organizationBn && (
              <span className="text-xs text-slate-400 font-normal hidden sm:inline">({job.organizationBn})</span>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-6 overflow-y-auto text-slate-300 [data-theme=light]:text-slate-700 text-sm">
          {/* Key Facts Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-400" />
                <span>Last Date</span>
              </div>
              <div className="text-sm font-bold text-white [data-theme=light]:text-slate-900 mt-1">
                {job.deadline}
              </div>
              <div className={`text-[11px] font-semibold mt-0.5 ${
                isExpired ? "text-rose-400" : isUrgent ? "text-amber-400 font-bold animate-pulse" : "text-emerald-400"
              }`}>
                {isExpired ? "Deadline Expired" : daysRemaining === 0 ? "Last Day Today!" : `${daysRemaining} days remaining`}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                <span>Pay Grade / Scale</span>
              </div>
              <div className="text-sm font-bold text-white [data-theme=light]:text-slate-900 mt-1 truncate" title={job.gradeOrSalary}>
                {job.gradeOrSalary || "National Pay Scale"}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {job.vacancyCount || "Multiple Posts"}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-purple-400" />
                <span>Age Limit</span>
              </div>
              <div className="text-xs font-bold text-white [data-theme=light]:text-slate-900 mt-1 leading-snug">
                {job.ageLimit || "18 to 30 years"}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-800/60 [data-theme=light]:bg-slate-50 border border-slate-700/60 [data-theme=light]:border-slate-200">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-amber-400" />
                <span>Application Fee</span>
              </div>
              <div className="text-xs font-bold text-white [data-theme=light]:text-slate-900 mt-1 leading-snug">
                {job.applicationFee || "See Notice"}
              </div>
            </div>
          </div>

          {/* Education & Eligibility */}
          <div className="p-4 rounded-2xl bg-blue-950/20 [data-theme=light]:bg-blue-50/80 border border-blue-500/25 space-y-2">
            <h4 className="font-bold text-blue-300 [data-theme=light]:text-blue-900 text-sm flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-blue-400" />
              <span>Educational Qualifications & Eligibility</span>
            </h4>
            <p className="text-xs leading-relaxed text-slate-300 [data-theme=light]:text-slate-700">
              {job.educationRequirement || "Graduate / Post Graduate degree from any recognized university according to the service rules of the recruiting authority."}
            </p>
          </div>

          {/* Official Description & Circular Overview */}
          <div className="space-y-3">
            <h4 className="font-bold text-white [data-theme=light]:text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-400" />
              <span>Official Circular Overview & Job Requirements</span>
            </h4>
            <div className="p-5 sm:p-6 rounded-2xl bg-slate-800/40 [data-theme=light]:bg-slate-50/90 border border-slate-700/70 [data-theme=light]:border-slate-200 shadow-inner">
              <FormattedJobContent content={job.description} accentColor="emerald" />
              {job.location && (
                <div className="pt-3 mt-4 border-t border-slate-700/60 [data-theme=light]:border-slate-200 flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Job Location: <strong className="text-slate-200 [data-theme=light]:text-slate-800 font-semibold">{job.location}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* Application Instructions Alert */}
          <div className="p-4 rounded-2xl bg-emerald-950/25 [data-theme=light]:bg-emerald-50 border border-emerald-500/30 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold text-emerald-300 [data-theme=light]:text-emerald-900">
                Official Application Instruction
              </div>
              <p className="text-slate-300 [data-theme=light]:text-slate-700">
                For Government and state-owned bank circulars, applications must be submitted online through the official portal ({job.sourcePortal}) before {job.deadline}. Submit application fees via Teletalk SMS or bank payment gateway within 72 hours of online form submission.
              </p>
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="p-5 border-t border-slate-700/80 [data-theme=light]:border-slate-200 bg-slate-950/50 [data-theme=light]:bg-slate-50 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Official Portal: <strong className="text-slate-200 [data-theme=light]:text-slate-800 font-semibold">{portalName}</strong></span>
          </div>

          <div className="flex items-center gap-2.5">
            {circularUrl && (
              <a
                href={circularUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`Open official circular notice: ${circularUrl}`}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-600 hover:border-slate-500 transition-all flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
              >
                <FileText className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>View Official Circular</span>
              </a>
            )}

            <a
              href={applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Direct application portal: ${applyUrl}`}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-1.5 hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <span>Apply Online Now</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

