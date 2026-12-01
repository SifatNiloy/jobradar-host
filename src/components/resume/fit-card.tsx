"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Lightbulb, TrendingUp, UserPlus, X } from "lucide-react";
import { FitAssessment } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Badge, Card, ProgressRing } from "@/components/ui/primitives";
import { FIT_META } from "@/lib/resume/fit";
import { cn } from "@/lib/utils";

export interface Tracker {
  totalJobs: number;
  missing: { skill: string; jobs: number }[];
}

const HEADLINES = {
  strong: "You are a strong match for this job",
  good: "You are a good match for this job",
  partial: "You match parts of this job",
  weak: "This job does not match your background yet",
} as const;

/**
 * The honest "should I apply?" check shown before any resume is written. For weak and partial
 * matches it asks whether to add background first or go ahead anyway.
 */
export function FitCard({
  fit,
  tracker,
  usedAI,
  gated,
  onAddBackground,
  onProceed,
  onChangeJob,
}: {
  fit: FitAssessment;
  tracker?: Tracker | null;
  usedAI: boolean;
  gated: boolean;
  onAddBackground: () => void;
  onProceed: () => void;
  onChangeJob: () => void;
}) {
  const meta = FIT_META[fit.level];
  const concern = fit.level === "weak" || fit.level === "partial";

  return (
    <Card
      className={cn(
        "space-y-4 p-5",
        fit.level === "weak" && "border-danger/40",
        fit.level === "partial" && "border-warning/40",
        !concern && "border-success/30"
      )}
    >
      <div className="flex items-start gap-4">
        <ProgressRing value={fit.score} size={56} stroke={5} className="shrink-0" />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-fg">{HEADLINES[fit.level]}</h2>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            {!usedAI && <Badge tone="warning">Quick check without AI</Badge>}
          </div>
          {fit.verdict && <p className="text-sm text-fg-muted">{fit.verdict}</p>}
        </div>
      </div>

      {(fit.reasons.length > 0 || fit.blockers.length > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {fit.reasons.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Why</h3>
              <ul className="space-y-1 text-sm text-fg">
                {fit.reasons.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-fg-subtle" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {fit.blockers.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-danger">Requirements you do not show yet</h3>
              <ul className="space-y-1 text-sm text-fg">
                {fit.blockers.map((b) => (
                  <li key={b} className="flex gap-2">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {fit.suggestion && (
        <p className="flex gap-2 rounded-lg bg-surface-2 p-3 text-sm text-fg">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            <span className="font-medium">Have related experience that is not in your profile? </span>
            {fit.suggestion}
          </span>
        </p>
      )}

      {tracker && tracker.totalJobs > 1 && tracker.missing.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-fg-muted">
          <TrendingUp className="h-3.5 w-3.5 text-accent" />
          Across your {tracker.totalJobs} analyzed jobs:
          {tracker.missing.slice(0, 4).map((m, i) => (
            <span key={m.skill}>
              <span className="font-medium text-fg">{m.skill}</span> is wanted by {m.jobs}
              {i < Math.min(tracker.missing.length, 4) - 1 ? "," : "."}
            </span>
          ))}
          <Link href="/resume-builder/insights" className="font-medium text-accent hover:underline">
            See skill insights
          </Link>
        </p>
      )}

      {gated && (
        <div className="space-y-3 border-t border-line pt-4">
          <p className="flex gap-2 text-sm text-fg">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            {fit.level === "weak"
              ? "A resume can only describe what you have done, so it may not get past screening. If you have relevant background that is missing from your profile, add it first."
              : "Adding any relevant background you left out will make this resume stronger. Or continue with what your profile has."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={onAddBackground}>
              <UserPlus className="h-4 w-4" /> Add background first
            </Button>
            <Button onClick={onProceed}>
              Proceed anyway <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" onClick={onChangeJob}>
              Choose a different job
            </Button>
          </div>
        </div>
      )}
      {!gated && concern && (
        <p className="flex items-center gap-1.5 text-xs text-fg-muted">
          <Check className="h-3.5 w-3.5" /> You chose to continue. The resume will lead with your most transferable experience.
        </p>
      )}
    </Card>
  );
}
