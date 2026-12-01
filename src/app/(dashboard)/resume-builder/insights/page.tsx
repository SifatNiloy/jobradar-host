"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  GraduationCap,
  ListChecks,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { RequirementType, SkillDemand, SkillInsights } from "@/types/resume";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader, ProgressRing, Segmented, Skeleton, Switch } from "@/components/ui/primitives";
import { AddJobsSheet } from "@/components/resume/add-jobs-sheet";
import { FIT_LEVELS, FIT_META } from "@/lib/resume/fit";
import { timeAgo } from "@/lib/job-format";
import { cn } from "@/lib/utils";

interface Response {
  insights: SkillInsights;
  aiAvailable: boolean;
}

const TABS: { id: RequirementType; label: string; empty: string; note?: string }[] = [
  { id: "hard", label: "Hard skills", empty: "Your profile shows every hard skill these jobs ask for." },
  {
    id: "soft",
    label: "Soft skills",
    empty: "Your profile shows every soft skill these jobs ask for.",
    note: "You may already have these. Recruiters only see what is written, so add a real example to your profile (a bullet or a line in “More about me”).",
  },
  { id: "qualification", label: "Qualifications", empty: "You meet every degree, certificate and licence these jobs list." },
];

const FIT_BAR: Record<string, string> = { strong: "bg-success", good: "bg-info", partial: "bg-warning", weak: "bg-danger" };

/** Renders the coach's plan: "## " headings, "- " bullets and **bold**. */
function PlanText({ text }: { text: string }) {
  const bold = (line: string) =>
    line.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={blocks.length} className="ml-4 list-disc space-y-1.5">
        {list.map((l, i) => (
          <li key={i}>{bold(l)}</li>
        ))}
      </ul>
    );
    list = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("- ") || line.startsWith("* ")) list.push(line.slice(2));
    else {
      flush();
      if (line.startsWith("#")) blocks.push(<h3 key={blocks.length} className="pt-2 text-sm font-semibold text-fg">{line.replace(/^#+\s*/, "")}</h3>);
      else if (line) blocks.push(<p key={blocks.length}>{bold(line)}</p>);
    }
  }
  flush();
  return <div className="space-y-2 text-sm leading-relaxed text-fg-muted">{blocks}</div>;
}

function DemandRow({
  d,
  rank,
  total,
  open,
  onToggle,
  onAction,
  busy,
}: {
  d: SkillDemand;
  rank: number;
  total: number;
  open: boolean;
  onToggle: () => void;
  onAction: (action: "have" | "learning" | "ignored" | "clear") => void;
  busy: boolean;
}) {
  const pct = Math.round(d.share * 100);
  return (
    <li className={cn("rounded-lg border border-line bg-surface", d.status === "ignored" && "opacity-60")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2.5 text-left" aria-expanded={open}>
          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-fg-subtle">{rank}</span>
          {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-fg-subtle" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-medium text-fg">{d.skill}</span>
              {d.status === "learning" && <Badge tone="accent">Learning</Badge>}
              {d.mustJobs > 0 && <span className="text-[11px] text-fg-subtle">required in {d.mustJobs}</span>}
            </span>
            <span className="mt-1 flex items-center gap-2">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(4, pct)}%` }} />
              </span>
              <span className="shrink-0 text-xs tabular-nums text-fg-muted">
                {d.jobs} of {total} jobs · {pct}%
              </span>
            </span>
          </span>
        </button>
        <div className="flex shrink-0 gap-1">
          {d.status === "ignored" ? (
            <Button size="xs" variant="secondary" disabled={busy} onClick={() => onAction("clear")}>
              <RotateCcw className="h-3.5 w-3.5" /> Restore
            </Button>
          ) : (
            <>
              <Button size="xs" variant="soft" disabled={busy} onClick={() => onAction("have")} title="Adds it to your career profile">
                <Check className="h-3.5 w-3.5" /> I have this
              </Button>
              <Button size="xs" variant={d.status === "learning" ? "primary" : "ghost"} disabled={busy} onClick={() => onAction(d.status === "learning" ? "clear" : "learning")}>
                <BookOpen className="h-3.5 w-3.5" /> Learning
              </Button>
              <Button
                size="xs"
                variant="ghost"
                className="text-danger hover:bg-danger/10 hover:text-danger"
                disabled={busy}
                onClick={() => onAction("ignored")}
                title="Remove from this list: wrong or not relevant to me"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            </>
          )}
        </div>
      </div>
      {open && (
        <div className="border-t border-line px-3 py-2 pl-14 text-xs text-fg-muted">
          Asked for by:{" "}
          {d.examples.map((e, i) => (
            <span key={e.id}>
              {i > 0 && ", "}
              <span className="text-fg">{e.title}</span>
              {e.company ? ` (${e.company})` : ""}
            </span>
          ))}
          {d.jobs > d.examples.length && ` and ${d.jobs - d.examples.length} more`}
        </div>
      )}
    </li>
  );
}

export default function SkillInsightsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<RequirementType>("hard");
  const [showHidden, setShowHidden] = useState(false);
  const [limit, setLimit] = useState(15);
  const [jobsShown, setJobsShown] = useState(10);
  const [open, setOpen] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const { data, isLoading } = useQuery<Response>({
    queryKey: ["skill-insights"],
    queryFn: async () => (await fetch("/api/resume/insights")).json(),
  });

  const act = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch("/api/resume/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      return json as { insights: SkillInsights };
    },
    onSuccess: (r, body) => {
      queryClient.setQueryData<Response>(["skill-insights"], (old) => (old ? { ...old, insights: r.insights } : old));
      if (body.action === "have") {
        queryClient.invalidateQueries({ queryKey: ["resume-career"] });
        toast.success(`Added “${body.skill}” to your career profile`);
      }
      if (body.action === "plan") toast.success("Your learning plan is ready");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const ins = data?.insights;
  const analyzedJobIds = useMemo(() => new Set((ins?.jobs || []).map((j) => j.jobId).filter((x): x is string => Boolean(x))), [ins]);

  if (isLoading || !ins) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 lg:py-8">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const total = ins.totalJobs;
  const byTab = ins.missing.filter((d) => d.type === tab && (showHidden || d.status !== "ignored"));
  const hiddenCount = ins.missing.filter((d) => d.type === tab && d.status === "ignored").length;
  const learning = ins.missing.filter((d) => d.status === "learning");
  const topGap = ins.missing.find((d) => d.status !== "ignored" && d.type !== "soft");
  const tabInfo = TABS.find((t) => t.id === tab)!;
  const plan = ins.plan;

  const onAction = (d: SkillDemand, action: "have" | "learning" | "ignored" | "clear") => {
    if (action === "have") {
      const what = d.type === "qualification" ? "qualification" : "skill";
      if (!confirm(`Add “${d.skill}” to your career profile? Only do this if you genuinely have this ${what}; it will appear on your resumes.`)) return;
      act.mutate({ action: "have", skill: d.skill, type: d.type });
    } else {
      act.mutate({ action: "status", key: d.key, status: action === "clear" ? null : action });
      if (action === "ignored") {
        toast(`Removed “${d.skill}”`, {
          action: { label: "Undo", onClick: () => act.mutate({ action: "status", key: d.key, status: d.status || null }) },
        });
      }
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <Link href="/resume-builder" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Resume builder
      </Link>
      <PageHeader
        title="Skill insights"
        description="Every job you analyze is counted here: what your target jobs ask for most, what you already have, and what to learn next."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add jobs
          </Button>
        }
      />

      {total === 0 ? (
        <Card>
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" />}
            title="No jobs analyzed yet"
            description="Paste job postings you are interested in, or analyze your saved jobs. Jobs you check while making a tailored resume are added automatically."
            action={
              <Button variant="primary" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" /> Add jobs
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-fg-muted">Jobs analyzed</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-fg">{total}</p>
              <p className="text-[11px] text-fg-subtle">{total - ins.aiJobs ? `${total - ins.aiJobs} with a quick check only` : "all checked with AI"}</p>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <ProgressRing value={ins.averageScore ?? 0} size={48} stroke={4.5} />
              <div>
                <p className="text-xs text-fg-muted">Average fit</p>
                <p className="text-sm font-medium text-fg">{ins.averageScore === null ? "Not rated" : `${ins.averageScore} / 100`}</p>
              </div>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-fg-muted">How well you match</p>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-3">
                {FIT_LEVELS.map((l) => (
                  <span key={l} className={FIT_BAR[l]} style={{ width: `${(ins.fitCounts[l] / total) * 100}%` }} />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-fg-muted">
                {FIT_LEVELS.map((l) => (
                  <span key={l} className="inline-flex items-center gap-1">
                    <span className={cn("h-2 w-2 rounded-full", FIT_BAR[l])} />
                    {FIT_META[l].label.split(" ")[0]} {ins.fitCounts[l]}
                  </span>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-fg-muted">Biggest gap</p>
              {topGap ? (
                <>
                  <p className="mt-1 truncate text-sm font-semibold text-fg">{topGap.skill}</p>
                  <p className="text-[11px] text-fg-subtle">
                    wanted by {topGap.jobs} of {total} jobs
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-fg">None. Your profile covers them.</p>
              )}
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                icon={<GraduationCap className="h-4 w-4" />}
                title="What to learn or show next"
                description="Things your target jobs ask for that your career profile does not show, most requested first."
              />
              <div className="space-y-3 px-5 pb-5">
                {learning.length > 0 && (
                  <p className="text-xs text-fg-muted">
                    Learning now:{" "}
                    {learning.map((d, i) => (
                      <span key={d.key}>
                        {i > 0 && ", "}
                        <span className="font-medium text-fg">{d.skill}</span>
                      </span>
                    ))}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Segmented
                    value={tab}
                    onChange={(t) => {
                      setTab(t);
                      setLimit(15);
                    }}
                    size="sm"
                    options={TABS.map((t) => ({
                      id: t.id,
                      label: `${t.label} (${ins.missing.filter((d) => d.type === t.id && d.status !== "ignored").length})`,
                    }))}
                  />
                  {hiddenCount > 0 && <Switch checked={showHidden} onChange={setShowHidden} label={<span className="text-xs">Show {hiddenCount} removed</span>} />}
                </div>
                {tabInfo.note && <p className="rounded-lg bg-surface-2 p-2.5 text-xs text-fg-muted">{tabInfo.note}</p>}
                {byTab.length === 0 ? (
                  <p className="py-6 text-center text-sm text-fg-muted">{tabInfo.empty}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {byTab.slice(0, limit).map((d, i) => (
                      <DemandRow
                        key={d.key}
                        d={d}
                        rank={i + 1}
                        total={total}
                        open={open === d.key}
                        onToggle={() => setOpen(open === d.key ? null : d.key)}
                        onAction={(a) => onAction(d, a)}
                        busy={act.isPending}
                      />
                    ))}
                  </ul>
                )}
                {byTab.length > limit && (
                  <Button size="sm" variant="ghost" onClick={() => setLimit(limit + 25)}>
                    Show more ({byTab.length - limit})
                  </Button>
                )}
              </div>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader
                  icon={<ListChecks className="h-4 w-4" />}
                  title="Your learning plan"
                  description={plan ? `Written ${timeAgo(plan.generatedAt)} from ${plan.jobsCount} jobs` : "An honest plan from your mentor, based on all analyzed jobs."}
                  action={
                    plan ? (
                      <Button size="icon-sm" variant="ghost" onClick={() => act.mutate({ action: "plan" })} disabled={!data.aiAvailable || act.isPending} aria-label="Write the plan again">
                        <RefreshCw className={cn("h-4 w-4", act.isPending && act.variables?.action === "plan" && "animate-spin")} />
                      </Button>
                    ) : undefined
                  }
                />
                <div className="space-y-3 px-5 pb-5">
                  {plan ? (
                    <>
                      {plan.jobsCount < total && (
                        <p className="rounded-lg bg-warning/10 p-2 text-xs text-fg">
                          {total - plan.jobsCount} new job{total - plan.jobsCount === 1 ? "" : "s"} since this plan. Refresh it to include them.
                        </p>
                      )}
                      <PlanText text={plan.text} />
                    </>
                  ) : (
                    <Button
                      variant="soft"
                      className="w-full"
                      onClick={() => act.mutate({ action: "plan" })}
                      loading={act.isPending && act.variables?.action === "plan"}
                      disabled={!data.aiAvailable}
                    >
                      <ListChecks className="h-4 w-4" /> Write my learning plan
                    </Button>
                  )}
                  {!data.aiAvailable && <p className="text-xs text-warning">Needs a Gemini API key.</p>}
                  {total < 5 && <p className="text-[11px] text-fg-subtle">The more jobs you add, the more reliable the patterns. Ten or more is a good start.</p>}
                </div>
              </Card>

              <Card>
                <CardHeader title="Your strengths in demand" description="Asked for by these jobs and already in your profile." />
                <div className="flex flex-wrap gap-1.5 px-5 pb-5">
                  {ins.strengths.length === 0 && <p className="text-sm text-fg-muted">None matched yet.</p>}
                  {ins.strengths.slice(0, 24).map((d) => (
                    <span key={d.key} className="inline-flex items-center gap-1 rounded-md border border-success/30 bg-success/8 px-2 py-0.5 text-xs text-fg">
                      {d.skill}
                      <span className="tabular-nums text-fg-subtle">{d.jobs}</span>
                    </span>
                  ))}
                </div>
              </Card>

              <Card>
                <CardHeader title="Roles you are targeting" />
                <ul className="space-y-2 px-5 pb-5 text-sm">
                  {ins.roles.map((r) => (
                    <li key={r.name} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-fg">{r.name}</span>
                      <span className="text-xs text-fg-muted">
                        {r.jobs} job{r.jobs === 1 ? "" : "s"}
                      </span>
                      {r.averageScore !== null && (
                        <Badge tone={r.averageScore >= 55 ? "success" : r.averageScore >= 35 ? "warning" : "danger"}>fit {r.averageScore}</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>

          <Card>
            <CardHeader title="Analyzed jobs" description="Most recent first. Remove a job to stop counting it." />
            <ul className="divide-y divide-line border-t border-line">
              {ins.jobs.slice(0, jobsShown).map((j) => (
                <li key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-fg">
                      {j.title}
                      {j.company && <span className="font-normal text-fg-muted"> · {j.company}</span>}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-fg-muted">
                      {timeAgo(j.analyzedAt)}
                      {j.missing.length > 0 && <span>· missing:</span>}
                      {j.missing.slice(0, 4).map((m) => (
                        <span key={m} className="rounded bg-surface-3 px-1.5 py-0.5 text-[11px] text-fg">
                          {m}
                        </span>
                      ))}
                      {j.missing.length > 4 && <span>+{j.missing.length - 4}</span>}
                    </p>
                  </div>
                  {j.fit && (
                    <Badge tone={FIT_META[j.fit.level].tone}>
                      {FIT_META[j.fit.level].label} · {j.fit.score}
                    </Badge>
                  )}
                  {!j.usedAI && <Badge>quick check</Badge>}
                  <div className="flex items-center gap-1">
                    {(j.jobId || j.hasDescription) && (
                      <ButtonLink
                        size="xs"
                        variant="ghost"
                        href={j.hasDescription ? `/resume-builder/new?analyzed=${j.id}` : `/resume-builder/new?jobId=${encodeURIComponent(j.jobId!)}`}
                      >
                        <FileText className="h-3.5 w-3.5" /> {j.documentIds.length ? `Resume (${j.documentIds.length})` : "Make resume"}
                      </ButtonLink>
                    )}
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${j.title}`}
                      onClick={() => confirm(`Stop counting “${j.title}”?`) && act.mutate({ action: "remove", id: j.id })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            {ins.jobs.length > jobsShown && (
              <div className="border-t border-line px-5 py-2">
                <Button size="sm" variant="ghost" onClick={() => setJobsShown(jobsShown + 20)}>
                  Show more ({ins.jobs.length - jobsShown})
                </Button>
              </div>
            )}
          </Card>
        </>
      )}

      <AddJobsSheet open={addOpen} onClose={() => setAddOpen(false)} analyzedJobIds={analyzedJobIds} />
    </div>
  );
}
