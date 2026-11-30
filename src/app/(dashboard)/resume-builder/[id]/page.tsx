"use client";

import { use, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCopy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  Loader2,
  Minimize2,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";
import {
  AssistAction,
  ResumeDesign,
  ResumeDocument,
  ResumeEntry,
  ResumeSection,
  SectionKind,
} from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Badge, Card, Field, Input, ProgressRing, Segmented, Select, Textarea } from "@/components/ui/primitives";
import { MenuItem, Popover } from "@/components/ui/overlay";
import { ResumePreview, PageMeasure } from "@/components/resume/resume-preview";
import { TemplateThumb } from "@/components/resume/template-thumb";
import {
  AutoTextarea,
  BasicsEditor,
  DateFormatSelect,
  EntryListEditor,
  SkillGroupsEditor,
  StringListEditor,
  TagInput,
  move,
} from "@/components/resume/editors";
import { analyzeAts } from "@/lib/resume/ats";
import { ACCENT_COLORS, ENTRY_KINDS, FONTS, LIST_KINDS, SECTION_TITLES, TEMPLATES, TEXT_KINDS, designForTemplate } from "@/lib/resume/templates";
import { newId, resumeToPlainText } from "@/lib/resume/text";
import { cn } from "@/lib/utils";
import { downloadUrl } from "@/lib/download";

type Tab = "content" | "design" | "ats" | "ai";
type SaveState = "saved" | "dirty" | "saving" | "error";

const ADDABLE: SectionKind[] = [
  "summary", "experience", "projects", "education", "skills", "certifications", "awards", "publications", "research",
  "teaching", "volunteer", "leadership", "languages", "interests", "references", "custom",
];

function newSection(kind: SectionKind): ResumeSection {
  const base = { id: newId("sec"), kind, title: SECTION_TITLES[kind], visible: true };
  if (TEXT_KINDS.includes(kind)) return { ...base, text: "" };
  if (kind === "skills") return { ...base, skillGroups: [] };
  if (LIST_KINDS.includes(kind)) return { ...base, items: [] };
  return { ...base, entries: [] };
}

/** One step of "fit to one page": shrink spacing first, then margins, line height and finally font size. */
function shrinkStep(d: ResumeDesign): ResumeDesign | null {
  if (d.sectionSpacing > 6) return { ...d, sectionSpacing: Math.max(6, d.sectionSpacing - 1) };
  if (d.margin > 11) return { ...d, margin: Math.max(11, d.margin - 1) };
  if (d.lineHeight > 1.18) return { ...d, lineHeight: Math.max(1.18, Math.round((d.lineHeight - 0.03) * 100) / 100) };
  if (d.fontSize > 9) return { ...d, fontSize: Math.max(9, d.fontSize - 0.25) };
  if (d.margin > 8) return { ...d, margin: d.margin - 1 };
  return null;
}

// ---------------------------------------------------------------------------
// Document state with undo/redo and debounced autosave
// ---------------------------------------------------------------------------

function useResumeDocument(id: string) {
  const [doc, setDoc] = useState<ResumeDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const past = useRef<ResumeDocument[]>([]);
  const future = useRef<ResumeDocument[]>([]);
  const lastPush = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const latest = useRef<ResumeDocument | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [history, setHistory] = useState({ undo: 0, redo: 0 });
  const syncHistory = () => setHistory({ undo: past.current.length, redo: future.current.length });

  useEffect(() => {
    fetch(`/api/resume/documents/${encodeURIComponent(id)}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || "Not found");
        latest.current = body.document;
        setDoc(body.document);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const save = useCallback(
    async (keepalive = false) => {
      const current = latest.current;
      if (!current) return;
      setSaveState("saving");
      try {
        const res = await fetch(`/api/resume/documents/${encodeURIComponent(id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(current),
          keepalive,
        });
        if (!res.ok) throw new Error();
        setSaveState(latest.current === current ? "saved" : "dirty");
      } catch {
        setSaveState("error");
      }
    },
    [id]
  );

  const scheduleSave = useCallback(() => {
    setSaveState("dirty");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), 900);
  }, [save]);

  /** Apply a change. Rapid edits with the same `key` are merged into one undo step. */
  const update = useCallback(
    (fn: (d: ResumeDocument) => ResumeDocument, key = "edit") => {
      const current = latest.current;
      if (!current) return;
      const now = Date.now();
      if (key !== lastPush.current.key || now - lastPush.current.at > 1000) {
        past.current = [...past.current.slice(-79), current];
        future.current = [];
      }
      lastPush.current = { key, at: now };
      const next = fn(current);
      latest.current = next;
      setDoc(next);
      syncHistory();
      scheduleSave();
    },
    [scheduleSave]
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev || !latest.current) return;
    future.current.push(latest.current);
    latest.current = prev;
    lastPush.current = { key: "", at: 0 };
    setDoc(prev);
    syncHistory();
    scheduleSave();
  }, [scheduleSave]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next || !latest.current) return;
    past.current.push(latest.current);
    latest.current = next;
    lastPush.current = { key: "", at: 0 };
    setDoc(next);
    syncHistory();
    scheduleSave();
  }, [scheduleSave]);

  // Flush pending changes when leaving the page.
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
        void save(true);
      }
    };
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      flush();
    };
  }, [save]);

  const flushNow = useCallback(async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    await save();
  }, [save]);

  return {
    doc,
    error,
    saveState,
    update,
    undo,
    redo,
    canUndo: history.undo > 0,
    canRedo: history.redo > 0,
    flushNow,
  };
}

// ---------------------------------------------------------------------------
// Section card
// ---------------------------------------------------------------------------

function SectionCard({
  section,
  index,
  count,
  onChange,
  onMove,
  onRemove,
  assist,
  suggestBullets,
  suggestSummary,
}: {
  section: ResumeSection;
  index: number;
  count: number;
  onChange: (s: ResumeSection, key?: string) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
  assist: (action: AssistAction, text: string) => Promise<string[]>;
  suggestBullets: (e: ResumeEntry) => Promise<string[]>;
  suggestSummary: () => Promise<string[]>;
}) {
  const [open, setOpen] = useState(index < 2);
  const [summaryOptions, setSummaryOptions] = useState<string[] | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const count_ = section.entries?.length ?? section.skillGroups?.length ?? section.items?.length;

  return (
    <div className={cn("rounded-xl border bg-surface", section.visible ? "border-line" : "border-dashed border-line opacity-70")}>
      <div className="flex items-center gap-1 px-2 py-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="rounded p-1 text-fg-subtle hover:text-fg"
          aria-label={open ? "Collapse section" : "Expand section"}
          aria-expanded={open}
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <input
          value={section.title}
          onChange={(e) => onChange({ ...section, title: e.target.value }, `title-${section.id}`)}
          className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-sm font-semibold text-fg hover:bg-surface-2 focus:bg-surface-2 focus:outline-none"
          aria-label="Section title"
        />
        {count_ !== undefined && <span className="text-xs tabular-nums text-fg-subtle">{count_}</span>}
        <button
          type="button"
          onClick={() => onChange({ ...section, visible: !section.visible })}
          className="rounded p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg"
          title={section.visible ? "Hide from resume" : "Show on resume"}
          aria-label={section.visible ? "Hide section" : "Show section"}
        >
          {section.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        </button>
        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="rounded p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label="Move section up">
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} className="rounded p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg disabled:opacity-30" aria-label="Move section down">
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (confirm(`Remove the “${section.title}” section?`)) onRemove();
          }}
          className="rounded p-1.5 text-fg-subtle hover:bg-danger/10 hover:text-danger"
          aria-label="Remove section"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {open && (
        <div className="border-t border-line p-3">
          {TEXT_KINDS.includes(section.kind) && (
            <div className="space-y-2">
              <AutoTextarea
                value={section.text || ""}
                onChange={(text) => onChange({ ...section, text }, `text-${section.id}`)}
                minRows={3}
                placeholder={section.kind === "summary" ? "2–4 sentences: who you are, your focus, and your strongest relevant result." : "Text. Use [label](https://url) for links."}
              />
              {section.kind === "summary" && (
                <Button
                  size="xs"
                  variant="soft"
                  loading={loadingSummary}
                  onClick={async () => {
                    setLoadingSummary(true);
                    try {
                      setSummaryOptions(await suggestSummary());
                    } finally {
                      setLoadingSummary(false);
                    }
                  }}
                >
                  {!loadingSummary && <Sparkles className="h-3.5 w-3.5" />} Write summary options
                </Button>
              )}
              {summaryOptions && (
                <div className="space-y-1 rounded-lg border border-accent/30 bg-accent/5 p-2">
                  {summaryOptions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        onChange({ ...section, text: s });
                        setSummaryOptions(null);
                      }}
                      className="flex w-full items-start gap-2 rounded-md p-1.5 text-left text-[13px] text-fg hover:bg-surface-2"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {ENTRY_KINDS.includes(section.kind) && (
            <EntryListEditor
              entries={section.entries || []}
              kind={section.kind}
              onChange={(entries) => onChange({ ...section, entries }, `entries-${section.id}`)}
              assist={assist}
              onSuggestBullets={suggestBullets}
            />
          )}
          {section.kind === "skills" && (
            <SkillGroupsEditor groups={section.skillGroups || []} onChange={(skillGroups) => onChange({ ...section, skillGroups }, `skills-${section.id}`)} />
          )}
          {(section.kind === "languages" || section.kind === "interests") && (
            <TagInput values={section.items || []} onChange={(items) => onChange({ ...section, items })} />
          )}
          {section.kind === "references" && (
            <StringListEditor
              items={section.items || []}
              onChange={(items) => onChange({ ...section, items }, `items-${section.id}`)}
              placeholder="Name, Title, Company — email / phone (or “Available on request”)"
            />
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function EditorView({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { doc, error, saveState, update, undo, redo, canUndo, canRedo, flushNow } = useResumeDocument(id);
  const [tab, setTab] = useState<Tab>("content");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [zoom, setZoom] = useState<"fit" | number>("fit");
  const [measure, setMeasure] = useState<PageMeasure | null>(null);
  const measureRef = useRef<PageMeasure | null>(null);
  const [fitting, setFitting] = useState(false);
  const fitSteps = useRef(0);
  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const shownWelcome = useRef(false);

  const deferredDoc = useDeferredValue(doc);
  const ats = useMemo(() => (deferredDoc ? analyzeAts(deferredDoc, deferredDoc.analysis?.keywords) : null), [deferredDoc]);

  useEffect(() => {
    if (doc && params.get("new") === "1" && !shownWelcome.current) {
      shownWelcome.current = true;
      toast.success("Draft ready. Review every line: you know your experience best.");
      router.replace(`/resume-builder/${id}`, { scroll: false });
    }
  }, [doc, params, router, id]);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      const inField = ["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName);
      if (k === "z" && !e.shiftKey && !inField) {
        e.preventDefault();
        undo();
      } else if ((k === "y" || (k === "z" && e.shiftKey)) && !inField) {
        e.preventDefault();
        redo();
      } else if (k === "s") {
        e.preventDefault();
        void flushNow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, flushNow]);

  // Auto-fit to one page: shrink one step per render until it fits or nothing is left to shrink.
  useEffect(() => {
    if (!fitting || !doc) return;
    const t = setTimeout(() => {
      const m = measureRef.current;
      if (!m) return;
      if (m.pages <= 1) {
        setFitting(false);
        toast.success("Fits on one page");
        return;
      }
      const next = shrinkStep(doc.design);
      fitSteps.current++;
      if (!next || fitSteps.current > 40) {
        setFitting(false);
        toast("Still more than one page at the smallest readable size. Hide a section or trim older bullets.");
        return;
      }
      update((d) => ({ ...d, design: next }), "autofit");
    }, 120);
    return () => clearTimeout(t);
  }, [fitting, doc, update]);

  const onMeasure = useCallback((m: PageMeasure) => {
    measureRef.current = m;
    setMeasure(m);
  }, []);

  const callAssist = useCallback(
    async (body: Record<string, unknown>): Promise<string[]> => {
      const res = await fetch("/api/resume/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, document: doc }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "AI request failed");
        return data.suggestions || [];
      }
      if (!data.usedAI) toast("AI unavailable: showing a basic cleanup instead.");
      return data.suggestions;
    },
    [doc]
  );

  const assist = useCallback((action: AssistAction, text: string) => callAssist({ action, text }), [callAssist]);
  const suggestBullets = useCallback((entry: ResumeEntry) => callAssist({ action: "bullets", entry }), [callAssist]);
  const suggestSummary = useCallback(() => callAssist({ action: "summary" }), [callAssist]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-sm text-fg">Could not open this resume: {error}</p>
        <Link href="/resume-builder" className="mt-3 inline-block text-sm text-accent hover:underline">
          Back to resume builder
        </Link>
      </div>
    );
  }
  if (!doc) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-fg-subtle" />
      </div>
    );
  }

  const setDesign = (patch: Partial<ResumeDesign>, key = "design") => update((d) => ({ ...d, design: { ...d.design, ...patch } }), key);
  const setSection = (i: number, s: ResumeSection, key?: string) =>
    update((d) => ({ ...d, sections: d.sections.map((x, j) => (j === i ? s : x)) }), key);

  const exportPdf = async () => {
    await flushNow();
    window.open(`/resume-print/${doc.id}?auto=1`, "_blank", "noopener");
  };
  const exportFile = async (format: "docx" | "txt" | "json") => {
    await flushNow();
    downloadUrl(`/api/resume/documents/${doc.id}/export?format=${format}`);
  };

  const pages = measure?.pages ?? 1;
  const overOnePage = doc.format === "resume" && pages > 1;
  const missingKinds = ADDABLE.filter((k) => k === "custom" || !doc.sections.some((s) => s.kind === k));

  const addMissingKeyword = (keyword: string) => {
    if (!confirm(`Add “${keyword}” to your skills? Only add it if you have genuinely used it.`)) return;
    update((d) => {
      const sections = [...d.sections];
      let idx = sections.findIndex((s) => s.kind === "skills");
      if (idx === -1) {
        sections.push(newSection("skills"));
        idx = sections.length - 1;
      }
      const s = { ...sections[idx], skillGroups: [...(sections[idx].skillGroups || [])] };
      let g = s.skillGroups.findIndex((x) => /additional|other/i.test(x.name));
      if (g === -1) {
        s.skillGroups.push({ id: newId("skg"), name: "Additional", skills: [] });
        g = s.skillGroups.length - 1;
      }
      s.skillGroups[g] = { ...s.skillGroups[g], skills: [...s.skillGroups[g].skills, keyword] };
      sections[idx] = s;
      return { ...d, sections };
    });
  };

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2 sm:px-4">
        <Link href="/resume-builder" className="rounded-md p-1.5 text-fg-muted hover:bg-surface-2 hover:text-fg" aria-label="Back to resume builder">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <input
          value={doc.name}
          onChange={(e) => update((d) => ({ ...d, name: e.target.value }), "name")}
          className="min-w-0 max-w-xs flex-1 rounded-md bg-transparent px-2 py-1 text-sm font-semibold text-fg hover:bg-surface-2 focus:bg-surface-2 focus:outline-none"
          aria-label="Document name"
        />
        <Segmented
          value={doc.format}
          onChange={(format) => update((d) => ({ ...d, format }))}
          options={[
            { id: "resume", label: "Resume", title: "One-page resume" },
            { id: "cv", label: "CV", title: "Multi-page CV" },
          ]}
          size="sm"
        />
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium",
            overOnePage ? "bg-warning/12 text-warning" : "bg-success/12 text-success"
          )}
          title={overOnePage ? "One-page resumes are expected for most jobs" : undefined}
        >
          {overOnePage ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          {pages} page{pages === 1 ? "" : "s"}
        </span>
        {overOnePage && (
          <Button size="xs" variant="soft" onClick={() => { fitSteps.current = 0; setFitting(true); }} loading={fitting}>
            {!fitting && <Minimize2 className="h-3.5 w-3.5" />} Fit to 1 page
          </Button>
        )}

        <div className="ml-auto flex items-center gap-1">
          <span className="hidden text-xs text-fg-subtle sm:inline" aria-live="polite">
            {saveState === "saving" ? "Saving…" : saveState === "dirty" ? "Unsaved" : saveState === "error" ? "Save failed" : "Saved"}
          </span>
          <Button size="icon-sm" variant="ghost" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)" aria-label="Redo">
            <Redo2 className="h-4 w-4" />
          </Button>
          <Segmented
            value={mobileView}
            onChange={setMobileView}
            options={[
              { id: "edit", label: "Edit" },
              { id: "preview", label: "Preview" },
            ]}
            size="sm"
            className="lg:hidden"
          />
          <Popover
            align="end"
            trigger={({ toggle }) => (
              <Button size="sm" variant="primary" onClick={toggle}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
          >
            {(close) => (
              <>
                <MenuItem icon={<Printer className="h-4 w-4" />} onClick={() => { close(); void exportPdf(); }}>
                  PDF <span className="ml-1 text-xs text-fg-subtle">ATS-safe, clickable links</span>
                </MenuItem>
                <MenuItem icon={<FileText className="h-4 w-4" />} onClick={() => { close(); void exportFile("docx"); }}>
                  Word (.docx)
                </MenuItem>
                <MenuItem icon={<FileCode2 className="h-4 w-4" />} onClick={() => { close(); void exportFile("txt"); }}>
                  Plain text (.txt)
                </MenuItem>
                <MenuItem
                  icon={<ClipboardCopy className="h-4 w-4" />}
                  onClick={() => {
                    close();
                    void navigator.clipboard.writeText(resumeToPlainText(doc)).then(() => toast.success("Copied as plain text, ready for job portal forms"));
                  }}
                >
                  Copy as text
                </MenuItem>
                <MenuItem icon={<FileCode2 className="h-4 w-4" />} onClick={() => { close(); void exportFile("json"); }}>
                  Backup (.json)
                </MenuItem>
              </>
            )}
          </Popover>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Editor panel */}
        <aside className={cn("w-full min-w-0 flex-col border-r border-line bg-canvas lg:flex lg:w-[480px] xl:w-[540px]", mobileView === "edit" ? "flex" : "hidden")}>
          <div className="flex gap-1 border-b border-line px-3 py-2">
            {(
              [
                ["content", "Content"],
                ["design", "Design"],
                ["ats", `ATS check${ats ? ` · ${ats.score}` : ""}`],
                ["ai", "AI tools"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  tab === t ? "bg-surface-3 text-fg" : "text-fg-muted hover:text-fg"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
            {tab === "content" && (
              <>
                {(doc.unverifiedSkills?.length || 0) > 0 && (
                  <div className="space-y-2 rounded-xl border border-warning/40 bg-warning/10 p-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <div className="text-sm text-fg">
                        <p className="font-medium">Please verify these skills</p>
                        <p className="text-xs text-fg-muted">
                          The AI used them, but they are not in your career profile or answers. Remove any you have not genuinely used.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pl-6">
                      {doc.unverifiedSkills!.map((skill) => (
                        <span key={skill} className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-surface py-0.5 pl-2 pr-1 text-xs text-fg">
                          {skill}
                          <button
                            type="button"
                            title="Keep: I have used this"
                            aria-label={`Keep ${skill}`}
                            onClick={() => update((d) => ({ ...d, unverifiedSkills: (d.unverifiedSkills || []).filter((s) => s !== skill) }))}
                            className="rounded p-0.5 text-success hover:bg-success/10"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Remove from resume"
                            aria-label={`Remove ${skill}`}
                            onClick={() =>
                              update((d) => ({
                                ...d,
                                unverifiedSkills: (d.unverifiedSkills || []).filter((s) => s !== skill),
                                sections: d.sections.map((s) => ({
                                  ...s,
                                  skillGroups: s.skillGroups?.map((g) => ({ ...g, skills: g.skills.filter((x) => x !== skill) })),
                                  entries: s.entries?.map((e) => ({ ...e, tags: e.tags?.filter((x) => x !== skill) })),
                                })),
                              }))
                            }
                            className="rounded p-0.5 text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <details className="group rounded-xl border border-line bg-surface" open={!doc.basics.name}>
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-semibold text-fg">
                    <ChevronRight className="h-4 w-4 text-fg-subtle transition-transform group-open:rotate-90" />
                    Header · contact & links
                  </summary>
                  <div className="border-t border-line p-3">
                    <BasicsEditor value={doc.basics} onChange={(basics) => update((d) => ({ ...d, basics }), "basics")} />
                  </div>
                </details>

                {doc.sections.map((s, i) => (
                  <SectionCard
                    key={s.id}
                    section={s}
                    index={i}
                    count={doc.sections.length}
                    onChange={(next, key) => setSection(i, next, key)}
                    onMove={(delta) => update((d) => ({ ...d, sections: move(d.sections, i, delta) }))}
                    onRemove={() => update((d) => ({ ...d, sections: d.sections.filter((_, j) => j !== i) }))}
                    assist={assist}
                    suggestBullets={suggestBullets}
                    suggestSummary={suggestSummary}
                  />
                ))}

                <Popover
                  trigger={({ toggle }) => (
                    <Button variant="secondary" className="w-full" onClick={toggle}>
                      <Plus className="h-4 w-4" /> Add section
                    </Button>
                  )}
                  className="max-h-72 w-64 overflow-y-auto"
                >
                  {(close) =>
                    missingKinds.map((k) => (
                      <MenuItem
                        key={k}
                        onClick={() => {
                          close();
                          update((d) => ({ ...d, sections: [...d.sections, newSection(k)] }));
                        }}
                      >
                        {SECTION_TITLES[k]}
                      </MenuItem>
                    ))
                  }
                </Popover>
                <p className="px-1 text-[11px] text-fg-subtle">
                  Tip: in any text you can write <code className="rounded bg-surface-3 px-1">[link text](https://url)</code> to add a clickable link, and{" "}
                  <code className="rounded bg-surface-3 px-1">**bold**</code> for emphasis.
                </p>
              </>
            )}

            {tab === "design" && (
              <div className="space-y-5">
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Template</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          update((d) => ({
                            ...d,
                            design: { ...designForTemplate(t.id), paper: d.design.paper, linkStyle: d.design.linkStyle, dateFormat: d.design.dateFormat },
                          }))
                        }
                        className={cn(
                          "flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors",
                          doc.design.template === t.id ? "border-accent bg-accent/8" : "border-line hover:border-line-strong"
                        )}
                        title={t.description}
                      >
                        <TemplateThumb templateId={t.id} format={doc.format} doc={doc} scale={0.17} />
                        <span className="text-xs font-medium text-fg">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Font">
                    <Select value={doc.design.fontFamily} onChange={(e) => setDesign({ fontFamily: e.target.value as ResumeDesign["fontFamily"] })}>
                      {Object.entries(FONTS).map(([id, f]) => (
                        <option key={id} value={id}>
                          {f.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Date format">
                    <DateFormatSelect value={doc.design.dateFormat} onChange={(v) => setDesign({ dateFormat: v as ResumeDesign["dateFormat"] })} />
                  </Field>
                </div>

                {(
                  [
                    ["fontSize", "Font size", 8.5, 12.5, 0.25, "pt"],
                    ["lineHeight", "Line spacing", 1.05, 1.7, 0.01, "×"],
                    ["margin", "Page margins", 8, 25, 1, "mm"],
                    ["sectionSpacing", "Section spacing", 3, 20, 1, "pt"],
                  ] as const
                ).map(([key, label, min, max, step, unit]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-fg-muted">{label}</span>
                      <span className="tabular-nums text-fg">
                        {doc.design[key]}
                        {unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={doc.design[key]}
                      onChange={(e) => setDesign({ [key]: Number(e.target.value) }, `design-${key}`)}
                      className="w-full accent-[var(--jr-accent)]"
                      aria-label={label}
                    />
                  </div>
                ))}

                <section className="space-y-2">
                  <h3 className="text-xs font-medium text-fg-muted">Accent color</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDesign({ accentColor: c })}
                        className={cn("h-7 w-7 rounded-full ring-offset-2 ring-offset-canvas", doc.design.accentColor === c && "ring-2 ring-accent")}
                        style={{ background: c }}
                        aria-label={`Accent ${c}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={doc.design.accentColor}
                      onChange={(e) => setDesign({ accentColor: e.target.value }, "design-color")}
                      className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent"
                      aria-label="Custom accent color"
                    />
                  </div>
                </section>

                <div className="grid gap-3">
                  <Field label="Header alignment">
                    <Segmented value={doc.design.headerAlign} onChange={(v) => setDesign({ headerAlign: v })} options={[{ id: "left", label: "Left" }, { id: "center", label: "Center" }]} size="sm" />
                  </Field>
                  <Field label="Paper size" hint="A4 for Bangladesh, Europe and Asia; Letter for the US and Canada.">
                    <Segmented value={doc.design.paper} onChange={(v) => setDesign({ paper: v })} options={[{ id: "a4", label: "A4" }, { id: "letter", label: "US Letter" }]} size="sm" />
                  </Field>
                  <Field
                    label="Header links"
                    hint={
                      doc.design.linkStyle === "label"
                        ? "Clickable words like “LinkedIn”. Some ATS read only visible text, so the short-URL style is safer for very old systems."
                        : "Shows short URLs like linkedin.com/in/you, readable even when printed."
                    }
                  >
                    <Segmented
                      value={doc.design.linkStyle}
                      onChange={(v) => setDesign({ linkStyle: v })}
                      options={[{ id: "label", label: "Clickable labels" }, { id: "url", label: "Short URLs" }]}
                      size="sm"
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <Button size="sm" onClick={() => { fitSteps.current = 0; setFitting(true); }} disabled={pages <= 1} loading={fitting}>
                    {!fitting && <Minimize2 className="h-4 w-4" />} Fit to one page
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      update((d) => ({ ...d, design: { ...designForTemplate(d.design.template), paper: d.design.paper, linkStyle: d.design.linkStyle, dateFormat: d.design.dateFormat } }))
                    }
                  >
                    <RotateCcw className="h-4 w-4" /> Reset to template defaults
                  </Button>
                </div>
              </div>
            )}

            {tab === "ats" && ats && (
              <div className="space-y-4">
                <Card className="flex items-center gap-4 p-4">
                  <ProgressRing value={ats.score} size={64} stroke={6} />
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold text-fg">ATS readiness {ats.score}/100</p>
                    <p className="text-xs text-fg-muted">
                      {ats.matchedKeywords.length + ats.missingKeywords.length > 0
                        ? `Keyword match ${ats.keywordScore}% · ${ats.wordCount} words`
                        : `${ats.wordCount} words · add target keywords below for a keyword score`}
                    </p>
                    <p className="mt-1 text-[11px] text-fg-subtle">Single-column layout, real text and standard headings are built into every template.</p>
                  </div>
                </Card>

                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Target keywords</h3>
                  </div>
                  {ats.missingKeywords.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs text-fg-muted">Missing — click one you genuinely have to add it to Skills, or work it into a bullet:</p>
                      <div className="flex flex-wrap gap-1">
                        {ats.missingKeywords.map((k) => (
                          <button key={k} type="button" onClick={() => addMissingKeyword(k)} className="rounded-md border border-danger/30 bg-danger/8 px-1.5 py-0.5 text-[11px] text-danger hover:bg-danger/15">
                            + {k}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {ats.matchedKeywords.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs text-fg-muted">Covered:</p>
                      <div className="flex flex-wrap gap-1">
                        {ats.matchedKeywords.map((k) => (
                          <Badge key={k} tone="success">
                            {k}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  <Field label="Edit target keywords" hint="Taken from the job analysis. Add any terms from the posting you want to cover.">
                    <TagInput
                      values={doc.analysis?.keywords || []}
                      onChange={(keywords) =>
                        update((d) => ({
                          ...d,
                          analysis: {
                            roleFamily: d.target.jobTitle,
                            summary: "",
                            mustHaves: [],
                            strengths: [],
                            gaps: [],
                            recommendedFormat: d.format,
                            sectionOrder: [],
                            ...(d.analysis || {}),
                            keywords,
                          },
                        }))
                      }
                    />
                  </Field>
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Checks</h3>
                  {ats.checks.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5 rounded-lg border border-line bg-surface p-3">
                      {c.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : c.status === "warn" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                      )}
                      <div className="text-sm">
                        <p className="font-medium text-fg">{c.label}</p>
                        <p className="text-xs text-fg-muted">{c.detail}</p>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {tab === "ai" && (
              <div className="space-y-4">
                <Card className="space-y-3 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-fg">Target</h3>
                    <p className="text-xs text-fg-muted">Used by the ATS check and every AI suggestion.</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Role">
                      <Input value={doc.target.jobTitle} onChange={(e) => update((d) => ({ ...d, target: { ...d.target, jobTitle: e.target.value } }), "target-title")} />
                    </Field>
                    <Field label="Company">
                      <Input value={doc.target.company || ""} onChange={(e) => update((d) => ({ ...d, target: { ...d.target, company: e.target.value } }), "target-company")} />
                    </Field>
                  </div>
                  <Field label="Job description">
                    <Textarea
                      rows={5}
                      value={doc.target.jobDescription || ""}
                      onChange={(e) => update((d) => ({ ...d, target: { ...d.target, jobDescription: e.target.value } }), "target-jd")}
                      placeholder="Paste the job description to improve keyword matching"
                    />
                  </Field>
                  {doc.analysis?.summary && <p className="rounded-lg bg-surface-2 p-3 text-xs text-fg-muted">{doc.analysis.summary}</p>}
                </Card>

                <Card className="space-y-3 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-fg">Cover letter</h3>
                    <p className="text-xs text-fg-muted">Written from this resume and the job description. Edit before sending.</p>
                  </div>
                  <Button
                    size="sm"
                    variant="soft"
                    loading={busy === "cover"}
                    onClick={async () => {
                      setBusy("cover");
                      try {
                        const r = await callAssist({ action: "cover_letter" });
                        if (r[0]) setCoverLetter(r[0]);
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    {busy !== "cover" && <Sparkles className="h-4 w-4" />} {coverLetter ? "Write another version" : "Write cover letter"}
                  </Button>
                  {coverLetter !== null && (
                    <>
                      <Textarea rows={14} value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} className="text-sm" />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => navigator.clipboard.writeText(coverLetter).then(() => toast.success("Copied"))}>
                          <ClipboardCopy className="h-4 w-4" /> Copy
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const blob = new Blob([coverLetter], { type: "text/plain" });
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(blob);
                            a.download = `Cover letter - ${doc.target.company || doc.target.jobTitle}.txt`;
                            a.click();
                            URL.revokeObjectURL(a.href);
                          }}
                        >
                          <Download className="h-4 w-4" /> Download
                        </Button>
                      </div>
                    </>
                  )}
                </Card>

                <Card className="space-y-3 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-fg">Rewrite from your career profile</h3>
                    <p className="text-xs text-fg-muted">
                      Generates a fresh tailored version as a new document (this one is kept), using the current target and your saved answers.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    loading={busy === "regen"}
                    onClick={async () => {
                      setBusy("regen");
                      try {
                        await flushNow();
                        const res = await fetch("/api/resume/generate", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            target: doc.target,
                            analysis: doc.analysis,
                            answers: doc.answers || [],
                            format: doc.format,
                            template: doc.design.template,
                            rememberAnswers: false,
                          }),
                        });
                        const body = await res.json();
                        if (!res.ok) throw new Error(body.error || "Failed");
                        router.push(`/resume-builder/${body.document.id}?new=1`);
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Failed");
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    {busy !== "regen" && <Sparkles className="h-4 w-4" />} Generate new version
                  </Button>
                  <Link href="/resume-builder/new" className="block text-xs text-accent hover:underline">
                    Tailor for a different job →
                  </Link>
                </Card>

                <p className="text-[11px] text-fg-subtle">
                  The AI only rephrases and selects from your own career profile and answers. Always read the final document before sending it.
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Preview */}
        <section className={cn("min-w-0 flex-1 flex-col bg-surface-2 lg:flex", mobileView === "preview" ? "flex" : "hidden")}>
          <div className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-fg-muted">
            <span>
              Live preview · {doc.design.paper === "a4" ? "A4" : "US Letter"}
              {doc.format === "resume" && pages > 1 && <span className="ml-2 text-warning">Overflows onto page {pages}</span>}
            </span>
            <Select
              value={String(zoom)}
              onChange={(e) => setZoom(e.target.value === "fit" ? "fit" : Number(e.target.value))}
              className="w-28"
              aria-label="Zoom"
            >
              <option value="fit">Fit width</option>
              <option value="0.75">75%</option>
              <option value="1">100%</option>
              <option value="1.25">125%</option>
            </Select>
          </div>
          <div className="min-h-0 flex-1 overflow-auto py-6">
            <ResumePreview doc={deferredDoc || doc} zoom={zoom} onMeasure={onMeasure} />
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ResumeEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense fallback={null}>
      <EditorView id={id} />
    </Suspense>
  );
}
