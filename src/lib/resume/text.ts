import { ResumeDesign, ResumeDocument, ResumeEntry, ResumeLink, ResumeSection } from "@/types/resume";
import { headerContent, printableItems, printableSections } from "./layout";

export { printableItems };

export function newId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// ---------------------------------------------------------------------------
// Inline markup: [label](https://url) links and **bold**
// ---------------------------------------------------------------------------

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; url: string };

const INLINE_RE = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s)]+)/g;

export function parseInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const m of input.matchAll(INLINE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) tokens.push({ type: "text", text: input.slice(last, idx) });
    if (m[1] && m[2]) tokens.push({ type: "link", text: m[1], url: m[2] });
    else if (m[3]) tokens.push({ type: "bold", text: m[3] });
    else if (m[4]) tokens.push({ type: "link", text: shortUrl(m[4]), url: m[4] });
    last = idx + m[0].length;
  }
  if (last < input.length) tokens.push({ type: "text", text: input.slice(last) });
  return tokens;
}

/** Plain text without markup (for ATS checks, DOCX fallbacks and the text export). */
export function stripInline(input: string, keepUrls = false): string {
  return parseInline(input)
    .map((t) => (t.type === "link" && keepUrls ? `${t.text} (${t.url})` : t.text))
    .join("");
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (trimmed.includes("@") && !trimmed.includes("/")) return `mailto:${trimmed}`;
  return `https://${trimmed}`;
}

export function shortUrl(url: string): string {
  return url
    .replace(/^mailto:/i, "")
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/\/$/, "");
}

export function detectLinkKind(url: string): ResumeLink["kind"] {
  const u = url.toLowerCase();
  if (u.includes("linkedin.com")) return "linkedin";
  if (u.includes("github.com") || u.includes("gitlab.com")) return "github";
  if (u.includes("scholar.google")) return "scholar";
  if (u.includes("vercel.app") || u.includes("netlify.app") || u.includes("github.io")) return "live";
  return "website";
}

/** True once the text looks like a finished address, so half-typed links are not copied around. */
export function isCompleteUrl(url: string): boolean {
  try {
    const u = new URL(normalizeUrl(url));
    return u.protocol === "mailto:" || u.protocol === "tel:" || /[a-z0-9-]\.[a-z]{2,}$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export function defaultLinkLabel(kind: ResumeLink["kind"]): string {
  return { linkedin: "LinkedIn", github: "GitHub", portfolio: "Portfolio", website: "Website", scholar: "Google Scholar", live: "Live preview", other: "Link" }[kind];
}

export function linkText(link: ResumeLink, style: ResumeDesign["linkStyle"]): string {
  return style === "url" ? shortUrl(link.url) : link.label || defaultLinkLabel(link.kind);
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatResumeDate(value: string | undefined, format: ResumeDesign["dateFormat"]): string {
  if (!value) return "";
  const m = value.trim().match(/^(\d{4})(?:-(\d{1,2}))?/);
  if (!m) return value.trim();
  const year = m[1];
  const month = m[2] ? Math.min(12, Math.max(1, parseInt(m[2], 10))) : null;
  if (format === "YYYY" || !month) return year;
  if (format === "MM/YYYY") return `${String(month).padStart(2, "0")}/${year}`;
  return `${MONTHS[month - 1]} ${year}`;
}

export function dateRange(entry: ResumeEntry, format: ResumeDesign["dateFormat"]): string {
  const start = formatResumeDate(entry.startDate, format);
  const end = entry.current ? "Present" : formatResumeDate(entry.endDate, format);
  if (start && end && start !== end) return `${start} – ${end}`;
  return start || end;
}

// ---------------------------------------------------------------------------
// Plain text export
// ---------------------------------------------------------------------------

function entryToText(entry: ResumeEntry, design: ResumeDesign): string[] {
  const lines: string[] = [];
  const head = [entry.title, entry.organization].filter(Boolean).join(" — ");
  const meta = [entry.location, dateRange(entry, design.dateFormat)].filter(Boolean).join(" | ");
  lines.push(meta ? `${head} (${meta})` : head);
  if (entry.orgUrl) lines.push(entry.orgUrl);
  for (const l of entry.links || []) if (l.url) lines.push(`${l.label}: ${l.url}`);
  if (entry.summary) lines.push(stripInline(entry.summary, true));
  for (const b of entry.bullets.filter(Boolean)) lines.push(`- ${stripInline(b, true)}`);
  if (entry.tags?.length) lines.push(`Tech: ${entry.tags.join(", ")}`);
  return lines;
}


export function sectionToText(section: ResumeSection & { entries?: (ResumeEntry & { projects?: ResumeEntry[] })[] }, design: ResumeDesign): string[] {
  const lines: string[] = [section.title.toUpperCase()];
  if (section.text) lines.push(stripInline(section.text, true));
  for (const e of section.entries || []) {
    lines.push(...entryToText(e, design));
    for (const p of e.projects || []) lines.push(...entryToText({ ...p, title: `Project: ${p.title}`, organization: undefined }, design));
    lines.push("");
  }
  for (const g of section.skillGroups || []) lines.push(`${g.name ? `${g.name}: ` : ""}${g.skills.join(", ")}`);
  for (const item of printableItems(section)) lines.push(`- ${stripInline(item, true)}`);
  return lines;
}

export function resumeToPlainText(doc: ResumeDocument): string {
  const header = headerContent(doc.basics, doc.design);
  const out: string[] = [doc.basics.name];
  if (header.headline) out.push(header.headline);
  out.push([header.email, header.phone, header.location].filter(Boolean).join(" | "));
  if (header.links.length) out.push(header.links.map((l) => `${l.label}: ${l.url}`).join(" | "));
  out.push("");
  for (const s of printableSections(doc)) {
    out.push(...sectionToText(s, doc.design), "");
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export function fileSafeName(name: string): string {
  return name.replace(/[^\p{L}\p{N}\s._-]/gu, "").replace(/\s+/g, "_").slice(0, 80) || "resume";
}
