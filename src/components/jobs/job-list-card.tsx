"use client";

import { memo, useState } from "react";
import { Bookmark, BookmarkCheck, Check, ExternalLink, MapPin } from "lucide-react";
import { JobListItem, SavedStatus } from "@/types/job";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { capitalize, formatMoney, hueFor, initials, matchTone, postedLabel, SAVED_STATUS_META } from "@/lib/job-format";

export function CompanyAvatar({ name, logo, size = "md" }: { name: string; logo?: string | null; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const dim = size === "lg" ? "h-12 w-12 text-sm" : size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs";
  const hue = hueFor(name || "?");
  const showLogo = Boolean(logo) && !failed;
  return (
    <div
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line font-semibold", dim)}
      style={showLogo ? undefined : { background: `hsl(${hue} 55% 50% / 0.14)`, color: `hsl(${hue} 60% 62%)` }}
      aria-hidden
    >
      {showLogo ? (
        <img
          src={logo!}
          alt=""
          className="h-full w-full bg-white object-contain p-1"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        initials(name || "?")
      )}
    </div>
  );
}

function MatchPill({ score }: { score: number }) {
  if (!score) return null;
  const tone = matchTone(score);
  return (
    <Badge tone={tone} className="tabular-nums" title="Match with your profile">
      {Math.round(score)}% match
    </Badge>
  );
}

interface JobListCardProps {
  job: JobListItem;
  onOpen: (job: JobListItem) => void;
  onToggleSave: (job: JobListItem, next: SavedStatus | null) => void;
  layout?: "grid" | "list";
}

export const JobListCard = memo(function JobListCard({ job, onOpen, onToggleSave, layout = "grid" }: JobListCardProps) {
  const posted = postedLabel(job.postedAt);
  const salary = formatMoney(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod);
  const score = job.match?.overallScore || 0;
  const saved = Boolean(job.savedStatus);
  // Only show skills you actually have that the job asks for; raw source tags are often noisy.
  const skills = (job.match?.strongMatches || []).slice(0, 4);

  return (
    <article
      className={cn(
        "group relative flex rounded-xl border border-line bg-surface transition-all hover:border-line-strong hover:shadow-card",
        layout === "grid" ? "flex-col p-4" : "flex-col gap-3 p-4 sm:flex-row sm:items-center"
      )}
    >
      <div className={cn("flex min-w-0 gap-3", layout === "list" && "sm:flex-1")}>
        <CompanyAvatar name={job.company} logo={job.companyLogo} />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold leading-snug text-fg">
            <button
              type="button"
              onClick={() => onOpen(job)}
              className="text-left after:absolute after:inset-0 after:content-[''] hover:text-accent focus:outline-none"
            >
              <span className="line-clamp-2">{job.title}</span>
            </button>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-muted">
            <span className="truncate font-medium">{job.company}</span>
            {job.location && (
              <>
                <span className="text-fg-subtle">·</span>
                <span className="inline-flex min-w-0 items-center gap-0.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{job.location}</span>
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {layout === "grid" && job.snippet && (
        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-fg-muted">{job.snippet}</p>
      )}

      <div className={cn("flex flex-wrap items-center gap-1.5", layout === "grid" ? "mt-3" : "sm:justify-end")}>
        <Badge tone={posted.tone} title={posted.title}>
          {posted.label}
        </Badge>
        {job.remoteType && <Badge>{capitalize(job.remoteType)}</Badge>}
        {job.seniorityLevel && <Badge>{capitalize(job.seniorityLevel)}</Badge>}
        {salary && <Badge tone="success">{salary}</Badge>}
        <MatchPill score={score} />
        {job.savedStatus && job.savedStatus !== "SAVED" && (
          <Badge tone={SAVED_STATUS_META[job.savedStatus]?.tone || "accent"}>
            {SAVED_STATUS_META[job.savedStatus]?.label}
          </Badge>
        )}
      </div>

      {layout === "grid" && skills.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1" title="Your skills this job asks for">
          <Check className="h-3 w-3 text-success" aria-hidden />
          {skills.map((s) => (
            <span key={s} className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-fg-muted">
              {s}
            </span>
          ))}
        </div>
      )}

      {layout === "grid" && <div className="min-h-4 flex-1" aria-hidden />}

      <div
        className={cn(
          "relative z-10 flex items-center gap-1",
          layout === "grid" ? "border-t border-line pt-3" : "sm:ml-2"
        )}
      >
        {layout === "grid" && (
          <span className="mr-auto truncate text-[11px] text-fg-subtle" title={`Source: ${job.sourceName}`}>
            {job.sourceName}
            {job.sourceCount > 1 ? ` +${job.sourceCount - 1}` : ""}
          </span>
        )}
        <button
          type="button"
          onClick={() => onToggleSave(job, saved ? null : "SAVED")}
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
            saved ? "text-accent hover:bg-accent/10" : "text-fg-subtle hover:bg-surface-2 hover:text-fg"
          )}
          aria-label={saved ? "Remove from tracker" : "Save to tracker"}
          title={saved ? "Saved — click to remove" : "Save to tracker"}
        >
          {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
        {job.sourceUrl && (
          <a
            href={job.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
            title={`Open on ${job.sourceName}`}
          >
            Apply <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </article>
  );
});

export function JobListCardSkeleton() {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex gap-3">
        <div className="h-10 w-10 animate-pulse rounded-lg bg-surface-3" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-3/4 animate-pulse rounded bg-surface-3" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-surface-3" />
        </div>
      </div>
      <div className="mt-4 space-y-1.5">
        <div className="h-2.5 w-full animate-pulse rounded bg-surface-3" />
        <div className="h-2.5 w-5/6 animate-pulse rounded bg-surface-3" />
      </div>
      <div className="mt-4 flex gap-1.5">
        <div className="h-4 w-14 animate-pulse rounded bg-surface-3" />
        <div className="h-4 w-12 animate-pulse rounded bg-surface-3" />
        <div className="h-4 w-16 animate-pulse rounded bg-surface-3" />
      </div>
    </div>
  );
}
