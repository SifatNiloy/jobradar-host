"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ClipboardPaste, ListChecks } from "lucide-react";
import { Job } from "@/types/job";
import { ResumeTarget, TargetAnalysis } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Textarea } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/overlay";
import { FIT_META } from "@/lib/resume/fit";
import { cn } from "@/lib/utils";

interface SavedItem {
  jobId: string;
  job: Job;
}

async function analyzeJob(target: ResumeTarget) {
  const res = await fetch("/api/resume/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target, format: "resume" }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Analysis failed");
  return body as { analysis: TargetAnalysis; usedAI: boolean };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Add jobs to the skill tracker without making a resume: paste postings one after another, or analyze saved jobs. */
export function AddJobsSheet({ open, onClose, analyzedJobIds }: { open: boolean; onClose: () => void; analyzedJobIds: Set<string> }) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"paste" | "saved">("paste");
  const [target, setTarget] = useState<ResumeTarget>({ jobTitle: "" });
  const [link, setLink] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const [added, setAdded] = useState<{ title: string; label: string; score: number }[]>([]);

  const { data: savedData } = useQuery<{ saved: SavedItem[] }>({
    queryKey: ["saved"],
    queryFn: async () => (await fetch("/api/saved")).json(),
    enabled: open,
  });
  const saved = savedData?.saved || [];
  const fresh = saved.filter((s) => !analyzedJobIds.has(s.jobId));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["skill-insights"] });

  const fetchLink = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/analyzer/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link }),
      });
      const body = await res.json();
      if (!body.success) throw new Error(body.error || "Could not read that page");
      return body as { title: string; company: string; description: string };
    },
    onSuccess: (b) =>
      setTarget((t) => ({
        ...t,
        jobTitle: b.title && b.title !== "Analyzed Position" ? b.title : t.jobTitle,
        company: b.company && b.company !== "Employer / Company" ? b.company : t.company,
        jobDescription: b.description,
        jobUrl: link,
      })),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not read that page"),
  });

  const pasted = useMutation({
    mutationFn: () => analyzeJob(target),
    onSuccess: (r) => {
      const fit = r.analysis.fit;
      setAdded((a) => [{ title: target.jobTitle, label: fit ? FIT_META[fit.level].label : "Added", score: fit?.score ?? 0 }, ...a]);
      setTarget({ jobTitle: "" });
      setLink("");
      refresh();
      toast.success(`Added “${target.jobTitle}”. Paste the next one.`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Analysis failed"),
  });

  const runSaved = async () => {
    const queue = saved.filter((s) => selected.has(s.jobId));
    let failed = 0;
    setProgress({ done: 0, total: queue.length, failed: 0 });
    for (let i = 0; i < queue.length; i++) {
      const { job } = queue[i];
      try {
        await analyzeJob({ jobId: job.id, jobTitle: job.title, company: job.company, jobDescription: job.description, jobUrl: job.sourceUrl });
      } catch {
        failed++;
      }
      setProgress({ done: i + 1, total: queue.length, failed });
      refresh();
      // Spread the requests out so the free AI quota is not exhausted at once.
      if (i < queue.length - 1) await sleep(1500);
    }
    setSelected(new Set());
    toast[failed ? "error" : "success"](failed ? `${queue.length - failed} analyzed, ${failed} failed` : `${queue.length} jobs analyzed`);
    setProgress(null);
  };

  const canPaste = target.jobTitle.trim().length > 1 && (target.jobDescription || "").trim().length >= 200;

  return (
    <Sheet open={open} onClose={() => !progress && onClose()} title="Add jobs to your skill tracker" description="Each job is analyzed for the skills it asks for. No resume is made." widthClass="max-w-xl">
      <div className="space-y-4 px-5 py-4">
        <Segmented
          value={mode}
          onChange={setMode}
          size="sm"
          options={[
            { id: "paste", label: <span className="inline-flex items-center gap-1.5"><ClipboardPaste className="h-3.5 w-3.5" /> Paste postings</span> },
            { id: "saved", label: <span className="inline-flex items-center gap-1.5"><ListChecks className="h-3.5 w-3.5" /> Saved jobs ({fresh.length} new)</span> },
          ]}
        />

        {mode === "paste" && (
          <div className="space-y-3">
            <Field label="Job link (optional)">
              <div className="flex gap-2">
                <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://company.com/careers/role" />
                <Button onClick={() => fetchLink.mutate()} loading={fetchLink.isPending} disabled={!link.trim()}>
                  Fetch
                </Button>
              </div>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Role *">
                <Input value={target.jobTitle} onChange={(e) => setTarget({ ...target, jobTitle: e.target.value })} placeholder="e.g. QA Engineer" />
              </Field>
              <Field label="Company">
                <Input value={target.company || ""} onChange={(e) => setTarget({ ...target, company: e.target.value })} />
              </Field>
            </div>
            <Field label="Job description *" hint={`${(target.jobDescription || "").length.toLocaleString()} characters (at least 200)`}>
              <Textarea rows={9} value={target.jobDescription || ""} onChange={(e) => setTarget({ ...target, jobDescription: e.target.value })} placeholder="Paste the whole posting" />
            </Field>
            <Button variant="primary" className="w-full" onClick={() => pasted.mutate()} loading={pasted.isPending} disabled={!canPaste}>
              {pasted.isPending ? "Analyzing…" : "Analyze and add"}
            </Button>
            {added.length > 0 && (
              <ul className="space-y-1 border-t border-line pt-3 text-xs text-fg-muted">
                {added.map((a, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-success" />
                    <span className="min-w-0 flex-1 truncate text-fg">{a.title}</span>
                    {a.label} · {a.score}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {mode === "saved" && (
          <div className="space-y-3">
            {saved.length === 0 && <p className="text-sm text-fg-muted">No saved jobs. Save jobs on the Discover page first.</p>}
            {saved.length > 0 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-fg-muted">{selected.size} selected</span>
                <Button size="xs" variant="ghost" onClick={() => setSelected(new Set(fresh.map((s) => s.jobId)))} disabled={!fresh.length || Boolean(progress)}>
                  Select all new ({fresh.length})
                </Button>
              </div>
            )}
            <ul className="max-h-[50vh] space-y-1 overflow-y-auto">
              {saved.map((s) => {
                const done = analyzedJobIds.has(s.jobId);
                const on = selected.has(s.jobId);
                return (
                  <li key={s.jobId}>
                    <button
                      type="button"
                      disabled={Boolean(progress)}
                      onClick={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(s.jobId)) next.delete(s.jobId);
                          else next.add(s.jobId);
                          return next;
                        })
                      }
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm",
                        on ? "border-accent bg-accent/8" : "border-line hover:border-line-strong"
                      )}
                    >
                      <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border", on ? "border-accent bg-accent text-accent-fg" : "border-line-strong")}>
                        {on && <Check className="h-3 w-3" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-fg">{s.job.title}</span>
                        <span className="block truncate text-xs text-fg-muted">{s.job.company}</span>
                      </span>
                      {done && <span className="text-[11px] text-success">Analyzed</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Button variant="primary" className="w-full" onClick={runSaved} disabled={!selected.size || Boolean(progress)} loading={Boolean(progress)}>
              {progress ? `Analyzing ${progress.done} of ${progress.total}…` : `Analyze ${selected.size || ""} selected`}
            </Button>
            {progress && <p className="text-xs text-fg-muted">Keep this panel open. About 10 seconds per job.</p>}
          </div>
        )}
      </div>
    </Sheet>
  );
}
