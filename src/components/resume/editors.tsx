"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowLeftRight,
  BookUser,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  ListPlus,
  Loader2,
  PenLine,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AssistAction, ResumeBasics, ResumeEntry, SectionKind, SkillGroup } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch } from "@/components/ui/primitives";
import { Popover, MenuItem } from "@/components/ui/overlay";
import { newId, normalizeUrl } from "@/lib/resume/text";
import { cn } from "@/lib/utils";
import { ENTRY_PRESETS, HEADER_PRESETS, LinksEditor, MoveToProject, TestLink } from "./link-editor";
import { PhotoInput } from "./cv-editors";

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

export function AutoTextarea({
  value,
  onChange,
  className,
  minRows = 1,
  ...props
}: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string;
  onChange: (v: string) => void;
  minRows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-fg placeholder:text-fg-subtle",
        "hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25",
        className
      )}
      {...props}
    />
  );
}

export function TagInput({
  values,
  onChange,
  placeholder = "Type and press Enter",
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(/[,;\n]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return;
    onChange([...values, ...parts.filter((p) => !values.some((v) => v.toLowerCase() === p.toLowerCase()))]);
    setDraft("");
  };
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1.5 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
      {values.map((v, i) => (
        <span key={`${v}-${i}`} className="inline-flex items-center gap-1 rounded bg-surface-3 py-0.5 pl-2 pr-1 text-xs text-fg">
          {v}
          <button
            type="button"
            onClick={() => onChange(values.filter((_, j) => j !== i))}
            className="rounded p-0.5 text-fg-subtle hover:text-fg"
            aria-label={`Remove ${v}`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => {
          if (/[,;]$/.test(e.target.value)) add(e.target.value);
          else setDraft(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && values.length) {
            onChange(values.slice(0, -1));
          }
        }}
        onBlur={() => add(draft)}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (/[,;\n]/.test(text)) {
            e.preventDefault();
            add(text);
          }
        }}
        placeholder={values.length ? "" : placeholder}
        className="min-w-24 flex-1 bg-transparent px-1 text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
      />
    </div>
  );
}

function IconAction({
  onClick,
  label,
  children,
  disabled,
  danger,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-md text-fg-subtle transition-colors disabled:opacity-30",
        danger ? "hover:bg-danger/10 hover:text-danger" : "hover:bg-surface-2 hover:text-fg"
      )}
    >
      {children}
    </button>
  );
}

export function move<T>(list: T[], index: number, delta: number): T[] {
  const next = [...list];
  const target = index + delta;
  if (target < 0 || target >= next.length) return list;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

// ---------------------------------------------------------------------------
// Basics (header)
// ---------------------------------------------------------------------------

export function BasicsEditor({
  value,
  onChange,
  hideableLinks,
  onMoveToProject,
  companies,
}: {
  value: ResumeBasics;
  onChange: (v: ResumeBasics) => void;
  hideableLinks?: boolean;
  onMoveToProject?: MoveToProject;
  /** Employers, offered when moving a link to a company project. */
  companies?: string[];
}) {
  const set = (patch: Partial<ResumeBasics>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-3">
      <PhotoInput value={value.photo} onChange={(photo) => set({ photo })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={value.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Headline" hint="Shown under your name, e.g. “Software Engineer | QA Automation”">
          <Input value={value.headline} onChange={(e) => set({ headline: e.target.value })} />
        </Field>
        <Field label="Email">
          <Input type="email" value={value.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Phone">
          <Input value={value.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="Location" className="sm:col-span-2">
          <Input value={value.location} onChange={(e) => set({ location: e.target.value })} placeholder="Dhaka, Bangladesh" />
        </Field>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-fg-muted">Profile links (LinkedIn, GitHub, portfolio)</span>
        <LinksEditor
          links={value.links}
          presets={HEADER_PRESETS}
          onChange={(links) => set({ links })}
          hideable={hideableLinks}
          onMoveToProject={onMoveToProject}
          companies={companies}
        />
        <p className="text-[11px] text-fg-subtle">
          Saved automatically and reused on every resume. Project links belong on the project itself, not here.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bullets with inline AI suggestions
// ---------------------------------------------------------------------------

export type AssistFn = (action: AssistAction, text: string) => Promise<string[]>;

const BULLET_ACTIONS: { id: AssistAction; label: string }[] = [
  { id: "improve", label: "Make it stronger" },
  { id: "quantify", label: "Show measurable impact" },
  { id: "keywords", label: "Add target keywords" },
  { id: "shorten", label: "Shorten" },
  { id: "expand", label: "Add detail" },
];

function BulletRow({
  value,
  onChange,
  onRemove,
  onMove,
  first,
  last,
  assist,
}: {
  value: string;
  onChange: (v: string) => void;
  onRemove: () => void;
  onMove: (delta: number) => void;
  first: boolean;
  last: boolean;
  assist?: AssistFn;
}) {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[] | null>(null);

  const run = async (action: AssistAction) => {
    if (!assist || !value.trim()) return;
    setLoading(true);
    try {
      setSuggestions(await assist(action, value));
    } finally {
      setLoading(false);
    }
  };

  const placeholderLeft = /\[(number|%|x|\d+)\]/i.test(value);

  return (
    <div className="group/bullet">
      <div className="flex items-start gap-1.5">
        <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-fg-subtle" aria-hidden />
        <AutoTextarea
          value={value}
          onChange={onChange}
          placeholder="Action verb + what you did + result, e.g. “Automated 300+ regression tests with Playwright, cutting release QA from 2 days to 3 hours”"
          className={cn("py-1.5 text-[13px]", placeholderLeft && "border-warning/60")}
        />
        <div className="flex shrink-0 flex-col opacity-60 transition-opacity group-hover/bullet:opacity-100 sm:flex-row">
          {assist && (
            <Popover
              align="end"
              trigger={({ toggle }) => (
                <IconAction label="AI rewrite" onClick={toggle} disabled={loading || !value.trim()}>
                  {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenLine className="h-3.5 w-3.5" />}
                </IconAction>
              )}
            >
              {(close) =>
                BULLET_ACTIONS.map((a) => (
                  <MenuItem
                    key={a.id}
                    onClick={() => {
                      close();
                      void run(a.id);
                    }}
                  >
                    {a.label}
                  </MenuItem>
                ))
              }
            </Popover>
          )}
          <IconAction label="Move up" onClick={() => onMove(-1)} disabled={first}>
            <ArrowUp className="h-3.5 w-3.5" />
          </IconAction>
          <IconAction label="Move down" onClick={() => onMove(1)} disabled={last}>
            <ArrowDown className="h-3.5 w-3.5" />
          </IconAction>
          <IconAction label="Delete bullet" danger onClick={onRemove}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconAction>
        </div>
      </div>
      {placeholderLeft && <p className="ml-3 mt-1 text-[11px] text-warning">Replace the [placeholder] with your real number.</p>}
      {suggestions && (
        <div className="ml-3 mt-2 space-y-1.5 rounded-lg border border-accent/30 bg-accent/5 p-2 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">AI suggestions</span>
            <button type="button" onClick={() => setSuggestions(null)} className="text-fg-subtle hover:text-fg" aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {suggestions.length === 0 && <p className="text-xs text-fg-muted">No suggestions this time.</p>}
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                onChange(s);
                setSuggestions(null);
              }}
              className="flex w-full items-start gap-2 rounded-md p-1.5 text-left text-[13px] text-fg hover:bg-surface-2"
            >
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span>{s}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BulletsEditor({
  bullets,
  onChange,
  assist,
  onSuggestBullets,
}: {
  bullets: string[];
  onChange: (b: string[]) => void;
  assist?: AssistFn;
  onSuggestBullets?: () => Promise<string[]>;
}) {
  const [suggesting, setSuggesting] = useState(false);
  const [suggested, setSuggested] = useState<string[] | null>(null);

  return (
    <div className="space-y-1.5">
      {bullets.map((b, i) => (
        <BulletRow
          key={i}
          value={b}
          first={i === 0}
          last={i === bullets.length - 1}
          onChange={(v) => onChange(bullets.map((x, j) => (j === i ? v : x)))}
          onRemove={() => onChange(bullets.filter((_, j) => j !== i))}
          onMove={(d) => onChange(move(bullets, i, d))}
          assist={assist}
        />
      ))}
      <div className="flex flex-wrap gap-1.5 pt-1">
        <Button size="xs" variant="ghost" onClick={() => onChange([...bullets, ""])}>
          <Plus className="h-3.5 w-3.5" /> Bullet
        </Button>
        {onSuggestBullets && (
          <Button
            size="xs"
            variant="soft"
            loading={suggesting}
            onClick={async () => {
              setSuggesting(true);
              try {
                setSuggested(await onSuggestBullets());
              } finally {
                setSuggesting(false);
              }
            }}
          >
            {!suggesting && <ListPlus className="h-3.5 w-3.5" />} Suggest bullets
          </Button>
        )}
      </div>
      {suggested && (
        <div className="space-y-1 rounded-lg border border-accent/30 bg-accent/5 p-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">Click to add</span>
            <button type="button" onClick={() => setSuggested(null)} className="text-fg-subtle hover:text-fg" aria-label="Dismiss">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {suggested.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                onChange([...bullets.filter((b) => b.trim()), s]);
                setSuggested((prev) => prev?.filter((_, j) => j !== i) || null);
              }}
              className="flex w-full items-start gap-2 rounded-md p-1.5 text-left text-[13px] text-fg hover:bg-surface-2"
            >
              <Plus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span>{s}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Entries (experience, education, projects, ...)
// ---------------------------------------------------------------------------

const ENTRY_LABELS: Partial<Record<SectionKind, { title: string; org: string; summary?: string; dates?: "range" | "single" }>> = {
  experience: { title: "Job title", org: "Company", summary: "One-line description (optional)", dates: "range" },
  workprojects: { title: "Project name", org: "Company you built it at", summary: "What it is (optional)", dates: "range" },
  projects: { title: "Project name", org: "Context (Personal, University, Open source)", summary: "What it is (optional)", dates: "range" },
  education: { title: "Degree and field", org: "Institution", summary: "GPA, honours, thesis (optional)", dates: "range" },
  certifications: { title: "Certification", org: "Issuer", dates: "single" },
  awards: { title: "Award or achievement", org: "Awarded by", summary: "Short description (optional)", dates: "single" },
  publications: { title: "Title", org: "Journal / conference", summary: "Authors", dates: "single" },
  training: { title: "Course or training", org: "Provider", summary: "Short description (optional)", dates: "range" },
  conferences: { title: "Event or talk", org: "Organizer", summary: "Short description (optional)", dates: "single" },
  memberships: { title: "Membership or role", org: "Organization", dates: "range" },
  research: { title: "Role / project", org: "Lab or institution", dates: "range" },
  teaching: { title: "Role / course", org: "Institution", dates: "range" },
  volunteer: { title: "Role", org: "Organization", dates: "range" },
  leadership: { title: "Role", org: "Organization", dates: "range" },
};

/** What the second field of an entry is called in other labels. */
const ORG_NOUN: Partial<Record<SectionKind, string>> = {
  experience: "company", workprojects: "company", education: "institution", certifications: "issuer", training: "provider", publications: "publisher",
};

export function blankEntry(): ResumeEntry {
  return { id: newId("ent"), title: "", bullets: [""] };
}

export function SpaceControl({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <Field label={`Extra space above: ${value ? `${value > 0 ? "+" : ""}${value}pt` : "none"}`}>
      <input
        type="range"
        min={-8}
        max={40}
        step={1}
        value={value || 0}
        onChange={(e) => onChange(Number(e.target.value) || undefined)}
        className="w-full accent-[var(--jr-accent)]"
        aria-label="Extra space above"
      />
    </Field>
  );
}

function EntryEditor({
  entry,
  kind,
  onChange,
  assist,
  onSuggestBullets,
  layoutControls,
  companies,
}: {
  layoutControls?: boolean;
  companies?: string[];
  entry: ResumeEntry;
  kind: SectionKind;
  onChange: (e: ResumeEntry) => void;
  assist?: AssistFn;
  onSuggestBullets?: (e: ResumeEntry) => Promise<string[]>;
}) {
  const labels = ENTRY_LABELS[kind] || ENTRY_LABELS.experience!;
  const set = (patch: Partial<ResumeEntry>) => onChange({ ...entry, ...patch });
  const showBullets = !["certifications", "publications", "conferences", "memberships"].includes(kind) || entry.bullets.length > 0;
  const linkCount = (entry.links?.length || 0) + (entry.orgUrl ? 1 : 0);

  return (
    <div className="space-y-3 pt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={labels.title}>
          <Input value={entry.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label={labels.org}>
          <Input
            value={entry.organization || ""}
            onChange={(e) => set({ organization: e.target.value })}
            list={companies?.length ? `companies-${entry.id}` : undefined}
          />
          {Boolean(companies?.length) && (
            <datalist id={`companies-${entry.id}`}>
              {companies!.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          )}
        </Field>
        {labels.dates === "range" ? (
          <>
            <Field label="Start" hint="YYYY-MM or YYYY">
              <Input value={entry.startDate || ""} onChange={(e) => set({ startDate: e.target.value })} placeholder="2023-04" />
            </Field>
            <Field label="End">
              <div className="flex items-center gap-2">
                <Input
                  value={entry.current ? "" : entry.endDate || ""}
                  disabled={entry.current}
                  onChange={(e) => set({ endDate: e.target.value })}
                  placeholder={entry.current ? "Present" : "2024-10"}
                />
                <Switch checked={Boolean(entry.current)} onChange={(v) => set({ current: v })} label={<span className="text-xs">Current</span>} />
              </div>
            </Field>
          </>
        ) : (
          <Field label="Date" hint="YYYY-MM or YYYY">
            <Input value={entry.endDate || entry.startDate || ""} onChange={(e) => set({ endDate: e.target.value, startDate: undefined })} placeholder="2024-06" />
          </Field>
        )}
        <Field label="Location" className={labels.dates === "single" ? "" : "sm:col-span-2"}>
          <Input value={entry.location || ""} onChange={(e) => set({ location: e.target.value })} placeholder="Dhaka / Remote" />
        </Field>
        {labels.summary && (
          <Field label={labels.summary} className="sm:col-span-2">
            <Input value={entry.summary || ""} onChange={(e) => set({ summary: e.target.value })} />
          </Field>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-line bg-surface p-3">
        <span className="text-xs font-semibold text-fg">Links{linkCount ? ` (${linkCount})` : ""}</span>
        <Field label={`Website of the ${ORG_NOUN[kind] || "organization"} (makes its name clickable)`}>
          <div className="flex items-center gap-1.5">
            <Input
              value={entry.orgUrl || ""}
              onChange={(e) => set({ orgUrl: e.target.value.trim() || undefined })}
              onBlur={(e) => set({ orgUrl: normalizeUrl(e.target.value) || undefined })}
              placeholder="https://…"
              inputMode="url"
              aria-label="Organization website"
            />
            <TestLink url={entry.orgUrl || ""} />
          </div>
        </Field>
        <LinksEditor links={entry.links || []} presets={ENTRY_PRESETS} onChange={(links) => set({ links })} />
      </div>

      {layoutControls && (
        <div className="space-y-3 rounded-lg border border-line bg-surface p-3">
          <span className="text-xs font-semibold text-fg">Layout of this entry</span>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`Position of the ${ORG_NOUN[kind] || "organization"} name`}>
              <Select
                value={entry.orgPlacement || ""}
                onChange={(e) => set({ orgPlacement: (e.target.value || undefined) as ResumeEntry["orgPlacement"] })}
                aria-label="Organization placement"
              >
                <option value="">As set in Design</option>
                <option value="same-line">Same line as the title</option>
                <option value="next-line">On the next line</option>
              </Select>
            </Field>
            <SpaceControl value={entry.spaceBefore} onChange={(spaceBefore) => set({ spaceBefore })} />
          </div>
          <Switch
            checked={Boolean(entry.pageBreakBefore)}
            onChange={(v) => set({ pageBreakBefore: v || undefined })}
            label={<span className="text-xs">Start this entry on a new page</span>}
          />
        </div>
      )}
      {showBullets && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Bullet points</span>
          <BulletsEditor
            bullets={entry.bullets}
            onChange={(bullets) => set({ bullets })}
            assist={assist}
            onSuggestBullets={onSuggestBullets ? () => onSuggestBullets(entry) : undefined}
          />
        </div>
      )}
      {["experience", "workprojects", "projects", "research"].includes(kind) && (
        <Field label="Technologies / tools" hint="Shown as “Tech: …” in templates that support it">
          <TagInput values={entry.tags || []} onChange={(tags) => set({ tags })} />
        </Field>
      )}
    </div>
  );
}

export function EntryListEditor({
  entries,
  kind,
  onChange,
  assist,
  onSuggestBullets,
  addLabel = "Add entry",
  layoutControls,
  companies,
  switchKind,
  saved,
}: {
  /** Show per-entry spacing, placement and visibility controls (used in the resume editor). */
  layoutControls?: boolean;
  /** Employers suggested for the company field. */
  companies?: string[];
  /** Moves a project to the other project list. */
  switchKind?: { label: string; onSwitch: (id: string) => void };
  /** Career profile entries not yet in this section. */
  saved?: ResumeEntry[];
  entries: ResumeEntry[];
  kind: SectionKind;
  onChange: (e: ResumeEntry[]) => void;
  assist?: AssistFn;
  onSuggestBullets?: (e: ResumeEntry) => Promise<string[]>;
  addLabel?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      {entries.map((entry, i) => {
        const isOpen = open === entry.id;
        return (
          <div key={entry.id} className={cn("rounded-lg border bg-surface-2/50", entry.hidden ? "border-dashed border-line" : "border-line")}>
            <div className="flex items-center gap-1 px-2 py-1.5">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : entry.id)}
                className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-1 text-left"
                aria-expanded={isOpen}
              >
                {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-fg-subtle" /> : <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" />}
                <span className={cn("min-w-0", entry.hidden && "opacity-60")}>
                  <span className="block truncate text-sm font-medium text-fg">
                    {entry.title || "Untitled"}
                    {entry.hidden && <span className="ml-1.5 text-xs font-normal text-fg-subtle">(hidden)</span>}
                  </span>
                  <span className="block truncate text-xs text-fg-muted">
                    {[entry.organization, entry.current ? `${entry.startDate || ""} – Present` : [entry.startDate, entry.endDate].filter(Boolean).join(" – ")]
                      .filter(Boolean)
                      .join(" · ") || "Click to edit"}
                  </span>
                </span>
              </button>
              {layoutControls && (
                <IconAction
                  label={entry.hidden ? "Show on this resume" : "Hide from this resume"}
                  onClick={() => onChange(entries.map((x, j) => (j === i ? { ...x, hidden: x.hidden ? undefined : true } : x)))}
                >
                  {entry.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </IconAction>
              )}
              <IconAction label="Move up" onClick={() => onChange(move(entries, i, -1))} disabled={i === 0}>
                <ArrowUp className="h-3.5 w-3.5" />
              </IconAction>
              <IconAction label="Move down" onClick={() => onChange(move(entries, i, 1))} disabled={i === entries.length - 1}>
                <ArrowDown className="h-3.5 w-3.5" />
              </IconAction>
              <IconAction label="Duplicate" onClick={() => onChange([...entries.slice(0, i + 1), { ...structuredClone(entry), id: newId("ent") }, ...entries.slice(i + 1)])}>
                <Copy className="h-3.5 w-3.5" />
              </IconAction>
              <IconAction label="Delete" danger onClick={() => onChange(entries.filter((_, j) => j !== i))}>
                <Trash2 className="h-3.5 w-3.5" />
              </IconAction>
            </div>
            {isOpen && (
              <div className="border-t border-line px-3 pb-3">
                {switchKind && (
                  <Button size="xs" variant="secondary" className="mt-3" onClick={() => switchKind.onSwitch(entry.id)}>
                    <ArrowLeftRight className="h-3.5 w-3.5" /> {switchKind.label}
                  </Button>
                )}
                <EntryEditor
                  companies={companies}
                  entry={entry}
                  kind={kind}
                  onChange={(e) => onChange(entries.map((x, j) => (j === i ? e : x)))}
                  assist={assist}
                  onSuggestBullets={onSuggestBullets}
                  layoutControls={layoutControls}
                />
              </div>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            const e = blankEntry();
            onChange([...entries, e]);
            setOpen(e.id);
          }}
        >
          <Plus className="h-4 w-4" /> {addLabel}
        </Button>
        {Boolean(saved?.length) && (
          <Popover
            className="max-h-64 w-72 overflow-y-auto"
            trigger={({ toggle }) => (
              <Button size="sm" variant="ghost" onClick={toggle}>
                <BookUser className="h-4 w-4" /> Add from my profile ({saved!.length})
              </Button>
            )}
          >
            {(close) =>
              saved!.map((s) => (
                <MenuItem
                  key={s.id}
                  onClick={() => {
                    close();
                    onChange([...entries, { ...structuredClone(s), id: newId("ent"), hidden: undefined }]);
                  }}
                >
                  {s.title || s.organization}
                </MenuItem>
              ))
            }
          </Popover>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skills and simple lists
// ---------------------------------------------------------------------------

export function SkillGroupsEditor({ groups, onChange }: { groups: SkillGroup[]; onChange: (g: SkillGroup[]) => void }) {
  return (
    <div className="space-y-2">
      {groups.map((g, i) => (
        <div key={g.id} className="space-y-1.5 rounded-lg border border-line bg-surface-2/50 p-2">
          <div className="flex items-center gap-1">
            <Input
              value={g.name}
              onChange={(e) => onChange(groups.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              placeholder="Group name (e.g. Testing tools)"
              className="h-8 text-xs font-medium"
            />
            <IconAction label="Move up" onClick={() => onChange(move(groups, i, -1))} disabled={i === 0}>
              <ArrowUp className="h-3.5 w-3.5" />
            </IconAction>
            <IconAction label="Move down" onClick={() => onChange(move(groups, i, 1))} disabled={i === groups.length - 1}>
              <ArrowDown className="h-3.5 w-3.5" />
            </IconAction>
            <IconAction label="Delete group" danger onClick={() => onChange(groups.filter((_, j) => j !== i))}>
              <Trash2 className="h-3.5 w-3.5" />
            </IconAction>
          </div>
          <TagInput values={g.skills} onChange={(skills) => onChange(groups.map((x, j) => (j === i ? { ...x, skills } : x)))} />
        </div>
      ))}
      <Button size="sm" variant="ghost" onClick={() => onChange([...groups, { id: newId("skg"), name: "", skills: [] }])}>
        <Plus className="h-4 w-4" /> Add skill group
      </Button>
    </div>
  );
}

export function StringListEditor({
  items,
  onChange,
  placeholder,
}: {
  items: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1">
          <Input value={item} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} placeholder={placeholder} />
          <IconAction label="Delete" danger onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconAction>
        </div>
      ))}
      <Button size="xs" variant="ghost" onClick={() => onChange([...items, ""])}>
        <Plus className="h-3.5 w-3.5" /> Add
      </Button>
    </div>
  );
}

export function DateFormatSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="MMM YYYY">Jan 2024</option>
      <option value="MM/YYYY">01/2024</option>
      <option value="YYYY">2024</option>
    </Select>
  );
}
