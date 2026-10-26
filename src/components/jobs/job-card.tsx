"use client";
import { useState } from "react";
import { Job, SavedStatus } from "@/types/job";
import { MatchBadge } from "./match-badge";
import { formatSalary, formatRelativeTime, decodeHtmlEntities, getFreshnessBadge } from "@/lib/utils";
import { Bookmark, MapPin, Building2, Globe, Check, ChevronRight, DollarSign, Target, Clock, Mic, ExternalLink } from "lucide-react";
import Link from "next/link";

interface JobCardProps {
  job: Job;
  onSelectJob: (job: Job) => void;
  onToggleSave?: (job: Job, currentStatus: SavedStatus | null) => void;
}

export function JobCard({ job, onSelectJob, onToggleSave }: JobCardProps) {
  const [isSaving, setIsSaving] = useState(false);
  const isSaved = Boolean(job.savedStatus);

  const handleSaveClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onToggleSave) return;
    setIsSaving(true);
    const newStatus = isSaved ? null : "SAVED";
    await onToggleSave(job, newStatus);
    setIsSaving(false);
  };

  const matchScore = job.match?.overallScore || 0;
  const hasSalary = Boolean(job.salaryMin || job.salaryMax);

  const cleanTitle = decodeHtmlEntities(job.title);
  const cleanCompany = decodeHtmlEntities(job.company);
  const cleanDescription = decodeHtmlEntities(job.description);

  return (
    <div
      onClick={() => onSelectJob(job)}
      className="group relative p-5 rounded-2xl border border-slate-800 [data-theme=light]:border-slate-200 bg-slate-900 [data-theme=light]:bg-white hover:border-slate-700 [data-theme=light]:hover:border-blue-400/60 transition-all duration-200 cursor-pointer shadow-lg shadow-black/10 [data-theme=light]:shadow-slate-200/50 hover:shadow-blue-500/5 flex flex-col justify-between overflow-hidden"
    >
      <div>
        {/* Card Header: Company, Location, Match Badge */}
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-slate-800/90 border border-slate-700 flex items-center justify-center font-bold text-slate-300 text-sm overflow-hidden shrink-0">
              {job.companyLogo ? (
                <img src={job.companyLogo} alt={cleanCompany} className="h-full w-full object-contain p-1" />
              ) : (
                <span>{cleanCompany.substring(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 group-hover:text-blue-400 transition-colors line-clamp-1 text-base">
                {cleanTitle}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                <span className="font-medium text-slate-300 flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-slate-500" />
                  {cleanCompany}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-slate-500" />
                  {job.location}
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <MatchBadge
              score={matchScore}
              size="md"
              status={job.match?.eligibilityStatus}
              verdict={job.match?.eligibilityVerdict}
            />
          </div>
        </div>

        {/* Tags row: Freshness, Remote, Seniority, Salary */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border flex items-center gap-1 ${getFreshnessBadge(job.postedAt).color}`}
            title={job.postedAt ? `Posted: ${new Date(job.postedAt).toLocaleString()}` : "Posting time not listed by source"}
          >
            <Clock className="h-3 w-3 shrink-0" />
            <span>{getFreshnessBadge(job.postedAt).label}</span>
          </span>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20 capitalize">
            {job.remoteType}
          </span>
          {job.match?.eligibilityVerdict && (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border flex items-center gap-1 ${
                job.match.eligibilityStatus === "ELIGIBLE"
                  ? "bg-emerald-500/15 text-emerald-400 [data-theme=light]:text-emerald-700 border-emerald-500/30"
                  : job.match.eligibilityStatus === "STRETCH"
                  ? "bg-amber-500/15 text-amber-400 [data-theme=light]:text-amber-700 border-amber-500/30"
                  : "bg-purple-500/15 text-purple-400 [data-theme=light]:text-purple-700 border-purple-500/30"
              }`}
            >
              <Target className="h-2.5 w-2.5" />
              {job.match.eligibilityVerdict}
            </span>
          )}
          {hasSalary ? (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <DollarSign className="h-3 w-3" />
              {formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod)}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-normal bg-slate-800/80 text-slate-400 border border-slate-700/50">
              Salary not disclosed
            </span>
          )}
        </div>

        {/* Brief snippet */}
        <p className="text-xs text-slate-400 line-clamp-2 mb-4 leading-relaxed">
          {cleanDescription}
        </p>

        {/* Skills preview */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {job.requiredSkills.slice(0, 5).map((skill, sIdx) => {
            const isMatched = job.match?.strongMatches.includes(skill);
            return (
              <span
                key={`${skill}-${sIdx}`}
                className={`px-2 py-0.5 rounded text-[11px] font-medium border flex items-center gap-1 ${
                  isMatched
                    ? "bg-blue-500/15 text-blue-300 border-blue-500/30 font-semibold"
                    : "bg-slate-800/80 text-slate-300 border-slate-700/60"
                }`}
              >
                {isMatched && <Check className="h-2.5 w-2.5 text-blue-400" />}
                {skill}
              </span>
            );
          })}
          {job.requiredSkills.length > 5 && (
            <span className="px-1.5 py-0.5 rounded text-[11px] text-slate-500">
              +{job.requiredSkills.length - 5}
            </span>
          )}
        </div>
      </div>

      {/* Card Footer */}
      <div className="pt-3 border-t border-slate-800/80 space-y-2 mt-auto">
        {/* Row 1: Source & Posted Date Metadata */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 gap-2">
          <span className="flex items-center gap-1 font-medium text-slate-300 truncate max-w-[60%]">
            <Globe className="h-3 w-3 text-blue-400 shrink-0" />
            <span className="truncate">{job.sourceName}</span>
          </span>
          <span className="flex items-center gap-1 text-slate-500 shrink-0">
            <Clock className="h-3 w-3 text-slate-500 shrink-0" />
            <span>{formatRelativeTime(job.postedAt)}</span>
          </span>
        </div>

        {/* Row 2: Action Buttons */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {job.sourceUrl && (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-sm shadow-blue-500/25 transition-all hover:scale-[1.03] cursor-pointer shrink-0"
                title={`Apply directly on ${job.sourceName || "Company Portal"}`}
              >
                <span>Apply</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}

            <Link
              href={`/interview?jobId=${job.id}`}
              onClick={(e) => e.stopPropagation()}
              className="px-2.5 py-1.5 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 flex items-center gap-1 font-semibold transition-all text-xs shadow-sm hover:scale-[1.03] truncate"
              title="Practice Mock Interview for this Job"
            >
              <Mic className="h-3.5 w-3.5 text-teal-400 shrink-0" />
              <span className="truncate hidden sm:inline">Mock Interview</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleSaveClick}
              disabled={isSaving}
              className={`h-8 w-8 rounded-lg border transition-all cursor-pointer flex items-center justify-center shrink-0 ${
                isSaved
                  ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                  : "bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200"
              }`}
              title={isSaved ? "Saved" : "Save Job"}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? "fill-amber-400" : ""}`} />
            </button>

            <span className="px-2.5 py-1.5 rounded-lg bg-blue-600/10 text-blue-400 hover:bg-blue-600/20 border border-blue-500/20 flex items-center gap-1 text-xs font-semibold transition-colors shrink-0">
              Details
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
