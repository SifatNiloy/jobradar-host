"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  ClipboardPaste,
  FileText,
  Globe,
  Info,
  Link2,
  Loader2,
  ScrollText,
  ClipboardCheck,
  FilePlus2,
} from "lucide-react";
import {
  CareerProfile,
  ClarifyingQuestion,
  QuestionAnswer,
  ResumeDocument,
  ResumeFormat,
  ResumeTarget,
  TargetAnalysis,
  TemplateId,
} from "@/types/resume";
import { Job } from "@/types/job";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Card, Field, Input, PageHeader, Segmented, Select, Switch, Textarea } from "@/components/ui/primitives";
import { TemplateThumb } from "@/components/resume/template-thumb";
import { UploadResume } from "@/components/resume/upload-resume";
import { FitCard, Tracker } from "@/components/resume/fit-card";
import { clearDraft, loadDraft, saveDraft } from "@/lib/resume/draft";
import { TEMPLATES, defaultTemplate, templatesFor } from "@/lib/resume/templates";
import { ResumeDocumentSummary } from "@/types/resume";
import { emptyCareer } from "@/lib/resume/assemble";
import { cn } from "@/lib/utils";

type Source = "saved" | "paste" | "link" | "role";
type Step = "target" | "questions" | "generating";

interface SavedItem {
  jobId: string;
  job: Job;
}

const SENIORITY = ["Internship", "Entry level", "Junior", "Mid level", "Senior", "Lead / Manager", "Executive / Director"];

function QuestionCard({
  q,
  answer,
  onChange,
  index,
}: {
  q: ClarifyingQuestion;
  answer: QuestionAnswer;
  onChange: (a: QuestionAnswer) => void;
  index: number;
}) {
  const toggle = (opt: string) => {
    const has = answer.selected.includes(opt);
    const selected = q.multi ? (has ? answer.selected.filter((o) => o !== opt) : [...answer.selected, opt]) : has ? [] : [opt];
    onChange({ ...answer, selected });
  };
  const answered = answer.selected.length > 0 || answer.text.trim().length > 0;
  return (
    <Card className={cn("p-5 transition-colors", answered && "border-accent/40")}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
            answered ? "bg-accent text-accent-fg" : "bg-surface-3 text-fg-muted"
          )}
        >
          {answered ? <Check className="h-3.5 w-3.5" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-sm font-medium text-fg">{q.question}</p>
            {q.why && <p className="mt-0.5 text-xs text-fg-muted">{q.why}</p>}
          </div>
          {q.options.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role={q.multi ? "group" : "radiogroup"}>
              {q.options.map((opt) => {
                const on = answer.selected.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    role={q.multi ? "checkbox" : "radio"}
                    aria-checked={on}
                    onClick={() => toggle(opt)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors",
                      on ? "border-accent bg-accent/12 text-fg" : "border-line text-fg-muted hover:border-line-strong hover:text-fg"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-3.5 w-3.5 shrink-0 items-center justify-center border",
                        q.multi ? "rounded" : "rounded-full",
                        on ? "border-accent bg-accent text-accent-fg" : "border-line-strong"
                      )}
                    >
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    {opt}
                  </button>
                );
              })}
              {q.multi && <span className="self-center text-[11px] text-fg-subtle">Select all that apply</span>}
            </div>
          )}
          {q.allowText && (
            <Textarea
              rows={2}
              value={answer.text}
              onChange={(e) => onChange({ ...answer, text: e.target.value })}
              placeholder={q.placeholder || "Write your answer (optional)"}
              className="text-sm"
            />
          )}
        </div>
      </div>
    </Card>
  );
}

function NewResumeWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const jobIdParam = params.get("jobId");
  const analyzedParam = params.get("analyzed");
  const draftParam = params.get("draft") === "1";

  const [step, setStep] = useState<Step>("target");
  const [source, setSource] = useState<Source>(jobIdParam ? "saved" : "paste");
  const [target, setTarget] = useState<ResumeTarget>({ jobTitle: "" });
  const [format, setFormat] = useState<ResumeFormat>("resume");
  const [template, setTemplate] = useState<TemplateId>("classic");
  const [linkUrl, setLinkUrl] = useState("");
  const [analysis, setAnalysis] = useState<TargetAnalysis | null>(null);
  const [questions, setQuestions] = useState<ClarifyingQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswer>>({});
  const [remember, setRemember] = useState(true);
  const [usedAI, setUsedAI] = useState(true);
  const [analyzedJobId, setAnalyzedJobId] = useState<string | null>(null);
  const [tracker, setTracker] = useState<Tracker | null>(null);
  const [fitAccepted, setFitAccepted] = useState(true);
  const [autoAnalyze, setAutoAnalyze] = useState(false);
  const prefilled = useRef(false);
  const [baseId, setBaseId] = useState("");
  const [uploading, setUploading] = useState(false);
  const { data: docsData } = useQuery<{ documents: ResumeDocumentSummary[] }>({
    queryKey: ["resume-docs"],
    queryFn: async () => (await fetch("/api/resume/documents")).json(),
  });

  const chooseBase = (id: string, summary?: { format: ResumeFormat; template: TemplateId }) => {
    setBaseId(id);
    const doc = summary || docsData?.documents.find((d) => d.id === id);
    if (doc) {
      setFormat(doc.format);
      setTemplate(doc.template);
    }
  };

  const { data: careerData } = useQuery<{ career: CareerProfile | null; aiAvailable: boolean }>({
    queryKey: ["resume-career"],
    queryFn: async () => (await fetch("/api/resume/career")).json(),
  });
  const { data: savedData } = useQuery<{ saved: SavedItem[] }>({
    queryKey: ["saved"],
    queryFn: async () => (await fetch("/api/saved")).json(),
  });

  const applyJob = (job: Job) =>
    setTarget((t) => ({
      ...t,
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      jobDescription: job.description,
      jobUrl: job.sourceUrl,
      seniority: job.seniorityLevel || t.seniority,
    }));

  // Started from a job card ("Tailor resume"), from the skill tracker, or back from adding background.
  useEffect(() => {
    if (prefilled.current) return;
    if (draftParam) {
      prefilled.current = true;
      const draft = loadDraft();
      if (!draft) return;
      setSource(draft.source);
      setTarget(draft.target);
      setFormat(draft.format);
      setTemplate(draft.template);
      setBaseId(draft.baseId);
      setLinkUrl(draft.linkUrl);
      setAutoAnalyze(true);
      return;
    }
    if (analyzedParam) {
      prefilled.current = true;
      fetch(`/api/resume/insights?job=${encodeURIComponent(analyzedParam)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          const job = body?.job;
          if (!job) return;
          setSource(job.jobId ? "saved" : "paste");
          setTarget({ jobTitle: job.title, company: job.company, jobDescription: job.description, jobId: job.jobId, jobUrl: job.jobUrl });
        })
        .catch(() => {});
      return;
    }
    if (!jobIdParam) return;
    prefilled.current = true;
    fetch(`/api/jobs/${encodeURIComponent(jobIdParam)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => body?.job && applyJob(body.job))
      .catch(() => {});
  }, [jobIdParam, analyzedParam, draftParam]);

  const fetchLink = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/analyzer/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: linkUrl }),
      });
      const body = await res.json();
      if (!body.success) throw new Error(body.error || "Could not read that page");
      return body as { title: string; company: string; description: string };
    },
    onSuccess: (b) => {
      setTarget((t) => ({
        ...t,
        jobTitle: b.title && b.title !== "Analyzed Position" ? b.title : t.jobTitle,
        company: b.company && b.company !== "Employer / Company" ? b.company : t.company,
        jobDescription: b.description,
        jobUrl: linkUrl,
      }));
      toast.success("Job description loaded. Check the title and company.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not read that page"),
  });

  const analyze = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/resume/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: source === "role" ? { ...target, jobDescription: undefined } : target, format }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Analysis failed");
      return body as {
        analysis: TargetAnalysis;
        questions: ClarifyingQuestion[];
        usedAI: boolean;
        analyzedJobId: string | null;
        tracker: Tracker | null;
      };
    },
    onSuccess: (r) => {
      setAnalysis(r.analysis);
      setQuestions(r.questions);
      setUsedAI(r.usedAI);
      setAnalyzedJobId(r.analyzedJobId);
      setTracker(r.tracker);
      // Weak and partial matches ask first: add background, or go ahead anyway.
      setFitAccepted(!r.analysis.fit || r.analysis.fit.level === "strong" || r.analysis.fit.level === "good");
      setAnswers(Object.fromEntries(r.questions.map((q) => [q.id, { questionId: q.id, question: q.question, selected: [], text: "" }])));
      setStep("questions");
      window.scrollTo({ top: 0 });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Analysis failed"),
  });

  const generate = useMutation({
    mutationFn: async (skipAnswers: boolean) => {
      const res = await fetch("/api/resume/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: source === "role" ? { ...target, jobDescription: undefined } : target,
          analysis,
          answers: skipAnswers ? [] : Object.values(answers),
          format,
          template,
          baseDocumentId: baseId || undefined,
          analyzedJobId: analyzedJobId || undefined,
          rememberAnswers: remember,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Generation failed");
      return body as { document: ResumeDocument; usedAI: boolean };
    },
    onMutate: () => setStep("generating"),
    onSuccess: (r) => {
      clearDraft();
      if (!r.usedAI) toast("AI was unavailable, so the resume was assembled from your profile without rewriting.");
      router.replace(`/resume-builder/${r.document.id}?new=1`);
    },
    onError: (e) => {
      setStep("questions");
      toast.error(e instanceof Error ? e.message : "Generation failed");
    },
  });

  // Back from the profile page: check the fit again with the new background.
  useEffect(() => {
    if (!autoAnalyze || !target.jobTitle) return;
    setAutoAnalyze(false);
    analyze.mutate();
  }, [autoAnalyze, target.jobTitle, analyze]);

  const addBackground = () => {
    const fit = analysis?.fit;
    // Named requirements make better writing prompts than the fit check's sentences.
    const rank = { qualification: 0, hard: 1, soft: 2 } as const;
    const unmet = (analysis?.requirements || [])
      .filter((r) => !r.met)
      .sort((a, b) => (a.importance === b.importance ? rank[a.type] - rank[b.type] : a.importance === "must" ? -1 : 1))
      .map((r) => r.skill);
    saveDraft({
      source,
      target,
      format,
      template,
      baseId,
      linkUrl,
      gaps: (unmet.length ? unmet : fit?.blockers || []).slice(0, 10),
      suggestion: fit?.suggestion,
    });
    router.push("/resume-builder/profile?from=new");
  };

  const career = careerData?.career || null;
  const answeredCount = Object.values(answers).filter((a) => a.selected.length || a.text.trim()).length;
  const canAnalyze = target.jobTitle.trim().length > 1 && (source === "role" || source === "saved" || (target.jobDescription || "").trim().length > 40);

  const SOURCES: { id: Source; label: React.ReactNode }[] = [
    { id: "saved", label: <span className="inline-flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" /> Saved job</span> },
    { id: "paste", label: <span className="inline-flex items-center gap-1.5"><ClipboardPaste className="h-3.5 w-3.5" /> Paste description</span> },
    { id: "link", label: <span className="inline-flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Job link</span> },
    { id: "role", label: <span className="inline-flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" /> Just a role</span> },
  ];

  if (step === "generating") {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
        <h1 className="mt-4 text-lg font-semibold text-fg">Writing your {format === "cv" ? "CV" : "resume"} for {target.jobTitle}</h1>
        <ul className="mt-6 space-y-2 text-left text-sm text-fg-muted">
          <li>• Reading your career profile and answers</li>
          <li>• Choosing the most relevant experience and projects</li>
          <li>• Rewriting bullets with the job&apos;s keywords, without inventing facts</li>
          <li>• Applying the {TEMPLATES.find((t) => t.id === template)?.name} template</li>
        </ul>
        <p className="mt-6 text-xs text-fg-subtle">This usually takes 20–60 seconds.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <Link href="/resume-builder" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Resume builder
      </Link>

      <PageHeader
        title={step === "target" ? "New tailored resume" : fitAccepted ? "A few questions" : "Fit check"}
        description={
          step === "target"
            ? "Tell the builder what you are applying for. It works for any role, even far from your current one."
            : fitAccepted
              ? "Answer what you can. Everything is optional, and your answers are saved to your career profile for next time."
              : "Before anything is written, here is how well your background matches this job."
        }
        eyebrow={
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <Badge tone={step === "target" ? "accent" : "success"}>1 Target</Badge>
            <ArrowRight className="h-3 w-3" />
            <Badge tone={step === "questions" ? "accent" : "neutral"}>2 Questions</Badge>
            <ArrowRight className="h-3 w-3" />
            <Badge>3 Edit & export</Badge>
          </div>
        }
      />

      {!career && careerData && (
        <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="text-fg">
            You have not built a career profile yet, so only the details on your Profile page will be used.{" "}
            <Link href="/resume-builder/profile" className="font-medium text-accent hover:underline">
              Set it up first
            </Link>{" "}
            for much better results.
          </div>
        </div>
      )}

      {step === "target" && (
        <>
          <Card className="space-y-4 p-5">
            <div>
              <h2 className="text-sm font-semibold text-fg">Start from your current resume (optional)</h2>
              <p className="mt-0.5 text-xs text-fg-muted">
                Upload it, or pick one you already have. The new version keeps its strong wording and links, and changes what this job needs.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Build on" className="min-w-64 flex-1">
                <Select value={baseId} onChange={(e) => chooseBase(e.target.value)} aria-label="Resume to build on">
                  <option value="">Only my career profile</option>
                  {docsData?.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.format === "cv" ? "CV" : "Resume"})
                    </option>
                  ))}
                </Select>
              </Field>
              <Button onClick={() => setUploading(!uploading)} aria-expanded={uploading}>
                {uploading ? "Close upload" : "Upload current resume"}
              </Button>
            </div>
            {uploading && (
              <UploadResume
                defaultFormat={format}
                submitLabel="Upload and build on it"
                onImported={(doc) => {
                  chooseBase(doc.id, { format: doc.format, template: doc.design.template });
                  setUploading(false);
                }}
              />
            )}
          </Card>

          <Card className="space-y-5 p-5">
            <Segmented value={source} onChange={setSource} options={SOURCES} size="sm" className="flex-wrap" />

            {source === "saved" && (
              <Field label="Job from your tracker">
                <Select
                  value={target.jobId || ""}
                  onChange={(e) => {
                    const item = savedData?.saved.find((s) => s.jobId === e.target.value);
                    if (item) applyJob(item.job);
                  }}
                >
                  <option value="">{savedData?.saved.length ? "Choose a saved job…" : "No saved jobs yet. Save jobs on the Discover page."}</option>
                  {target.jobId && !savedData?.saved.some((s) => s.jobId === target.jobId) && (
                    <option value={target.jobId}>
                      {target.jobTitle} — {target.company}
                    </option>
                  )}
                  {savedData?.saved.map((s) => (
                    <option key={s.jobId} value={s.jobId}>
                      {s.job.title} — {s.job.company}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {source === "link" && (
              <Field label="Job posting URL" hint="Works with most company career pages, Greenhouse, Lever, Workable and similar. LinkedIn often blocks automatic reading; paste the text instead.">
                <div className="flex gap-2">
                  <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://company.com/careers/qa-engineer" />
                  <Button onClick={() => fetchLink.mutate()} loading={fetchLink.isPending} disabled={!linkUrl.trim()}>
                    Fetch
                  </Button>
                </div>
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target role *">
                <Input value={target.jobTitle} onChange={(e) => setTarget({ ...target, jobTitle: e.target.value })} placeholder="e.g. QA Engineer, Operations Executive, AI Engineer" />
              </Field>
              <Field label="Company">
                <Input value={target.company || ""} onChange={(e) => setTarget({ ...target, company: e.target.value })} placeholder="Optional" />
              </Field>
              <Field label="Seniority">
                <Select value={target.seniority || ""} onChange={(e) => setTarget({ ...target, seniority: e.target.value })}>
                  <option value="">Not specified</option>
                  {SENIORITY.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Industry">
                <Input value={target.industry || ""} onChange={(e) => setTarget({ ...target, industry: e.target.value })} placeholder="e.g. Fintech, Telecom, Banking, EdTech" />
              </Field>
            </div>

            {source !== "role" && (
              <Field
                label={source === "paste" ? "Job description *" : "Job description"}
                hint={target.jobDescription ? `${target.jobDescription.length.toLocaleString()} characters` : "Paste the full posting: responsibilities and requirements give the best keyword match."}
              >
                <Textarea
                  rows={8}
                  value={target.jobDescription || ""}
                  onChange={(e) => setTarget({ ...target, jobDescription: e.target.value })}
                  placeholder="Paste the job description here…"
                />
              </Field>
            )}

            <Field label="Anything to emphasize or avoid?" hint="Optional instructions for the writer">
              <Input
                value={target.notes || ""}
                onChange={(e) => setTarget({ ...target, notes: e.target.value })}
                placeholder="e.g. Emphasize leadership and client communication; downplay frontend work"
              />
            </Field>
          </Card>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-fg">Format</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { id: "resume", icon: FileText, title: "Resume · 1 page", text: "Concise and targeted. Best for most private-sector, tech and business jobs." },
                  { id: "cv", icon: ScrollText, title: "CV · multi-page", text: "Complete record with education, research, publications and teaching. For academia, scholarships, government or international roles." },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    if (f.id !== format) setTemplate(defaultTemplate(f.id));
                    setFormat(f.id);
                  }}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                    format === f.id ? "border-accent bg-accent/8" : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <f.icon className={cn("mt-0.5 h-5 w-5 shrink-0", format === f.id ? "text-accent" : "text-fg-subtle")} />
                  <span>
                    <span className="block text-sm font-semibold text-fg">{f.title}</span>
                    <span className="mt-0.5 block text-xs text-fg-muted">{f.text}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-fg">Template</h2>
            <p className="text-xs text-fg-muted">
              All templates use real text and standard headings, so applicant tracking systems can read them. CV layouts can include your photo
              and personal details. You can switch later.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {templatesFor(format).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-xl border p-3 text-left transition-colors",
                    template === t.id ? "border-accent bg-accent/8" : "border-line bg-surface hover:border-line-strong"
                  )}
                >
                  <TemplateThumb career={career || emptyCareer()} templateId={t.id} format={format} />
                  <span className="w-full">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                      {t.name} {template === t.id && <Check className="h-3.5 w-3.5 text-accent" />}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-fg-muted">{t.bestFor}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <div className="flex justify-end gap-2">
            <Button
              onClick={() => generate.mutate(true)}
              disabled={!target.jobTitle.trim() || analyze.isPending}
              title="Skip the analysis and questions"
            >
              Skip questions
            </Button>
            <Button variant="primary" size="lg" onClick={() => analyze.mutate()} loading={analyze.isPending} disabled={!canAnalyze}>
              {!analyze.isPending && <ClipboardCheck className="h-4 w-4" />}
              {analyze.isPending ? "Checking your fit…" : "Check fit & continue"}
            </Button>
          </div>
        </>
      )}

      {step === "questions" && analysis?.fit && (
        <FitCard
          fit={analysis.fit}
          tracker={tracker}
          usedAI={usedAI}
          gated={!fitAccepted}
          onAddBackground={addBackground}
          onProceed={() => setFitAccepted(true)}
          onChangeJob={() => {
            setStep("target");
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {step === "questions" && analysis && fitAccepted && (
        <>
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-fg">{analysis.roleFamily || target.jobTitle}</h2>
              {!usedAI && <Badge tone="warning">Basic analysis (AI unavailable)</Badge>}
            </div>
            {analysis.summary && <p className="text-sm text-fg-muted">{analysis.summary}</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {analysis.strengths.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-success">Your matching strengths</h3>
                  <ul className="space-y-1 text-sm text-fg">
                    {analysis.strengths.map((s) => (
                      <li key={s} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {analysis.gaps.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-warning">Gaps to address</h3>
                  <ul className="space-y-1 text-sm text-fg">
                    {analysis.gaps.map((s) => (
                      <li key={s} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {analysis.keywords.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">ATS keywords for this target</h3>
                <div className="flex flex-wrap gap-1">
                  {analysis.keywords.map((k) => (
                    <Badge key={k}>{k}</Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <div className="space-y-3">
            {questions.length === 0 && <p className="text-sm text-fg-muted">No questions needed: your profile already covers this target.</p>}
            {questions.map((q, i) => (
              <QuestionCard
                key={q.id}
                q={q}
                index={i}
                answer={answers[q.id]}
                onChange={(a) => setAnswers({ ...answers, [q.id]: a })}
              />
            ))}
          </div>

          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Switch checked={remember} onChange={setRemember} label={<span className="text-sm text-fg">Remember my answers for future resumes</span>} />
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setStep("target")}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button variant="primary" size="lg" onClick={() => generate.mutate(false)}>
                <FilePlus2 className="h-4 w-4" /> Generate {format === "cv" ? "CV" : "resume"}
                {questions.length > 0 && <span className="text-accent-fg/80">({answeredCount}/{questions.length} answered)</span>}
              </Button>
            </div>
          </div>
        </>
      )}

      {step === "target" && (
        <p className="text-center text-xs text-fg-subtle">
          Prefer to start from scratch? <ButtonLink href="/resume-builder" variant="ghost" size="xs">Create a general resume</ButtonLink>
        </p>
      )}
    </div>
  );
}

export default function NewResumePage() {
  return (
    <Suspense fallback={null}>
      <NewResumeWizard />
    </Suspense>
  );
}
