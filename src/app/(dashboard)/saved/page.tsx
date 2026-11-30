"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, ExternalLink, FileText, MapPin, NotebookPen, Search, Trash2 } from "lucide-react";
import { Job, SavedStatus } from "@/types/job";
import { CompanyAvatar } from "@/components/jobs/job-list-card";
import { JobDetails } from "@/components/jobs/job-details";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, Input, PageHeader, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/pagination";
import { useUrlState } from "@/hooks/use-url-state";
import { paginate } from "@/hooks/use-debounced";
import { useSaveJob } from "@/hooks/use-job-actions";
import { postedLabel, SAVED_STATUS_META } from "@/lib/job-format";
import { cn } from "@/lib/utils";

interface SavedItem {
  jobId: string;
  status: SavedStatus;
  notes?: string;
  savedAt: string;
  updatedAt: string;
  job: Job;
}

const PIPELINE: SavedStatus[] = ["SAVED", "INTERESTED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
const DEFAULTS = { status: "all", q: "", page: 1, job: "" };
const PAGE_SIZE = 15;

function NotesEditor({ item, onSave }: { item: SavedItem; onSave: (notes: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(item.notes || "");
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-xs text-fg-muted hover:bg-surface-2"
      >
        <NotebookPen className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span className={cn("line-clamp-2", !item.notes && "italic text-fg-subtle")}>{item.notes || "Add notes…"}</span>
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <Textarea
        autoFocus
        rows={3}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Recruiter name, referral, follow-up date, interview notes…"
        className="text-xs"
      />
      <div className="flex justify-end gap-1.5">
        <Button size="xs" variant="ghost" onClick={() => { setValue(item.notes || ""); setOpen(false); }}>
          Cancel
        </Button>
        <Button size="xs" variant="primary" onClick={() => { onSave(value); setOpen(false); }}>
          Save notes
        </Button>
      </div>
    </div>
  );
}

function TrackerView() {
  const [state, setState] = useUrlState(DEFAULTS);
  const saveJob = useSaveJob();

  const { data, isLoading } = useQuery<{ saved: SavedItem[]; missing: number }>({
    queryKey: ["saved"],
    queryFn: async () => (await fetch("/api/saved")).json(),
  });

  const all = useMemo(() => data?.saved || [], [data]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const item of all) c[item.status] = (c[item.status] || 0) + 1;
    return c;
  }, [all]);

  const filtered = useMemo(() => {
    const q = state.q.trim().toLowerCase();
    return all.filter(
      (item) =>
        (state.status === "all" || item.status === state.status) &&
        (!q || `${item.job.title} ${item.job.company} ${item.notes || ""}`.toLowerCase().includes(q))
    );
  }, [all, state.status, state.q]);

  const page = paginate(filtered, state.page, PAGE_SIZE);
  const closeJob = useCallback(() => setState({ job: "" }), [setState]);

  const activeCount = (counts.APPLIED || 0) + (counts.INTERVIEW || 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Application tracker"
        description="Every job you saved, where it stands, and your notes. Change a status as you progress."
        actions={
          <ButtonLink href="/discover" variant="secondary">
            <Search className="h-4 w-4" /> Find more jobs
          </ButtonLink>
        }
      />

      {/* Pipeline summary */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {PIPELINE.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setState({ status: state.status === s ? "all" : s, page: 1 })}
            className={cn(
              "rounded-xl border p-3 text-left transition-colors",
              state.status === s ? "border-accent bg-accent/10" : "border-line bg-surface hover:border-line-strong"
            )}
          >
            <div className="text-xl font-semibold tabular-nums text-fg">{counts[s] || 0}</div>
            <div className="text-xs text-fg-muted">{SAVED_STATUS_META[s].label}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
          <Input
            value={state.q}
            onChange={(e) => setState({ q: e.target.value, page: 1 })}
            placeholder="Search saved jobs and notes"
            className="pl-9"
          />
        </div>
        <Select value={state.status} onChange={(e) => setState({ status: e.target.value, page: 1 })} className="sm:w-48">
          <option value="all">All statuses ({all.length})</option>
          {PIPELINE.map((s) => (
            <option key={s} value={s}>
              {SAVED_STATUS_META[s].label} ({counts[s] || 0})
            </option>
          ))}
        </Select>
      </div>

      {activeCount > 0 && state.status === "all" && (
        <p className="text-xs text-fg-muted">
          {activeCount} application{activeCount === 1 ? "" : "s"} in progress. Use notes to record follow-up dates.
        </p>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bookmark className="h-5 w-5" />}
            title={all.length === 0 ? "No saved jobs yet" : "Nothing matches"}
            description={
              all.length === 0
                ? "Bookmark jobs on the Discover page and they will show up here, ready to track."
                : "Try another status or search term."
            }
            action={all.length === 0 ? <ButtonLink href="/discover" variant="primary">Browse jobs</ButtonLink> : undefined}
          />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {page.items.map((item) => {
            const posted = postedLabel(item.job.postedAt);
            return (
              <div key={item.jobId} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_170px_minmax(0,260px)_auto] md:items-start">
                <div className="flex min-w-0 gap-3">
                  <CompanyAvatar name={item.job.company} logo={item.job.companyLogo} />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setState({ job: item.jobId }, { push: true })}
                      className="text-left text-sm font-semibold text-fg hover:text-accent"
                    >
                      <span className="line-clamp-1">{item.job.title}</span>
                    </button>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-fg-muted">
                      <span>{item.job.company}</span>
                      {item.job.location && (
                        <span className="inline-flex items-center gap-0.5">
                          · <MapPin className="h-3 w-3" /> {item.job.location}
                        </span>
                      )}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone={posted.tone}>{posted.label}</Badge>
                      <Badge>Updated {new Date(item.updatedAt).toLocaleDateString()}</Badge>
                    </div>
                  </div>
                </div>

                <Select
                  value={item.status}
                  onChange={(e) => saveJob.mutate({ jobId: item.jobId, status: e.target.value as SavedStatus, notes: item.notes })}
                  aria-label="Application status"
                >
                  {PIPELINE.map((s) => (
                    <option key={s} value={s}>
                      {SAVED_STATUS_META[s].label}
                    </option>
                  ))}
                </Select>

                <NotesEditor
                  key={`${item.jobId}-${item.updatedAt}`}
                  item={item}
                  onSave={(notes) => saveJob.mutate({ jobId: item.jobId, status: item.status, notes })}
                />

                <div className="flex items-center gap-1 md:justify-end">
                  <ButtonLink
                    href={`/resume-builder/new?jobId=${encodeURIComponent(item.jobId)}`}
                    variant="ghost"
                    size="icon-sm"
                    title="Tailor a resume for this job"
                    aria-label="Tailor a resume for this job"
                  >
                    <FileText className="h-4 w-4" />
                  </ButtonLink>
                  {item.job.sourceUrl && (
                    <ButtonLink
                      href={item.job.sourceUrl}
                      external
                      variant="ghost"
                      size="icon-sm"
                      title="Open job posting"
                      aria-label="Open job posting"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </ButtonLink>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Remove from tracker"
                    aria-label="Remove from tracker"
                    onClick={() => saveJob.mutate({ jobId: item.jobId, status: null })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {filtered.length > PAGE_SIZE && (
        <Pagination
          page={page.page}
          totalPages={page.totalPages}
          total={page.total}
          pageSize={PAGE_SIZE}
          onPageChange={(p) => setState({ page: p })}
          itemLabel="saved jobs"
        />
      )}

      {(data?.missing || 0) > 0 && (
        <p className="text-xs text-fg-subtle">
          {data!.missing} saved job{data!.missing === 1 ? " is" : "s are"} no longer in the job database and {data!.missing === 1 ? "is" : "are"} hidden.
        </p>
      )}

      <p className="text-xs text-fg-subtle">
        Tip: open a job and use <Link href="/resume-builder" className="text-accent hover:underline">Tailor resume</Link> to
        create a version of your resume for that exact posting.
      </p>

      <JobDetails jobId={state.job || null} onClose={closeJob} />
    </div>
  );
}

export default function SavedJobsPage() {
  return (
    <Suspense fallback={null}>
      <TrackerView />
    </Suspense>
  );
}
