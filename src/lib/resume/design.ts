import { ResumeDesign, TemplateId } from "@/types/resume";
import { BULLETS, FONTS, HEADER_STYLES, HEADING_STYLES, SKILLS_LAYOUTS, TEMPLATES, designForTemplate } from "./templates";

/**
 * Validates a design coming from the editor or from disk. Settings added after a document was
 * saved are filled in so that it keeps looking the way it did.
 */
export function sanitizeDesign(raw: unknown, fallbackTemplate: TemplateId = "classic"): ResumeDesign {
  const r = (raw || {}) as Partial<ResumeDesign>;
  const template = TEMPLATES.some((t) => t.id === r.template) ? (r.template as TemplateId) : fallbackTemplate;
  const base = designForTemplate(template);
  const num = (v: unknown, min: number, max: number, def: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T => (allowed.includes(v as T) ? (v as T) : def);

  const margin = num(r.margin, 6, 30, base.margin);
  const sectionSpacing = num(r.sectionSpacing, 2, 30, base.sectionSpacing);
  const derived = Math.round(sectionSpacing * 0.45 * 2) / 2;

  return {
    template,
    fontFamily: r.fontFamily && r.fontFamily in FONTS ? r.fontFamily : base.fontFamily,
    fontSize: num(r.fontSize, 8, 13, base.fontSize),
    lineHeight: num(r.lineHeight, 1, 1.8, base.lineHeight),
    margin,
    sectionSpacing,
    accentColor: typeof r.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(r.accentColor) ? r.accentColor : base.accentColor,
    paper: r.paper === "letter" ? "letter" : "a4",
    linkStyle: r.linkStyle === "url" ? "url" : "label",
    dateFormat: pick(r.dateFormat, ["MMM YYYY", "MM/YYYY", "YYYY"], "MMM YYYY"),
    headerAlign: pick(r.headerAlign, ["left", "center"], base.headerAlign),
    marginY: num(r.marginY, 6, 30, margin),
    headingSpacing: num(r.headingSpacing, 0, 20, derived),
    entrySpacing: num(r.entrySpacing, 0, 24, derived),
    bulletSpacing: num(r.bulletSpacing, 0, 8, base.bulletSpacing),
    nameScale: num(r.nameScale, 1.4, 3.2, base.nameScale),
    headingScale: num(r.headingScale, 0.9, 1.6, base.headingScale),
    orgPlacement: pick(r.orgPlacement, ["same-line", "next-line"], base.orgPlacement),
    datePlacement: pick(r.datePlacement, ["right", "inline", "below", "left"], base.datePlacement),
    orgSeparator: pick(r.orgSeparator, ["dash", "pipe", "comma", "at"], "dash"),
    linkPlacement: pick(r.linkPlacement, ["inline", "below"], "inline"),
    showPhoto: typeof r.showPhoto === "boolean" ? r.showPhoto : base.showPhoto,
    photoShape: pick(r.photoShape, ["portrait", "rounded", "circle"], "rounded"),
    photoSize: num(r.photoSize, 20, 50, base.photoSize),
    photoSide: pick(r.photoSide, ["left", "right"], "right"),
    headingStyle: pick(r.headingStyle, HEADING_STYLES.map((h) => h.id), base.headingStyle),
    headerStyle: pick(r.headerStyle, HEADER_STYLES.map((h) => h.id), base.headerStyle),
    skillsLayout: pick(r.skillsLayout, SKILLS_LAYOUTS.map((h) => h.id), base.skillsLayout),
    bullet: pick(r.bullet, BULLETS, base.bullet),
    showTags: typeof r.showTags === "boolean" ? r.showTags : base.showTags,
    linkColor: pick(r.linkColor, ["accent", "text"], "accent"),
    projectPlacement: pick(r.projectPlacement, ["section", "under-job"], "section"),
    showProjectCompany: typeof r.showProjectCompany === "boolean" ? r.showProjectCompany : true,
    hiddenContact: Array.isArray(r.hiddenContact)
      ? (["headline", "email", "phone", "location"] as const).filter((f) => r.hiddenContact!.includes(f))
      : [],
    contactSeparator: pick(r.contactSeparator, ["|", "•", "·"], "|"),
    linksOwnLine: Boolean(r.linksOwnLine),
  };
}

export const ORG_SEPARATORS: Record<ResumeDesign["orgSeparator"], string> = { dash: " — ", pipe: " | ", comma: ", ", at: " at " };

/** Link color actually used: near-black accents would hide links, so they fall back to a clear blue. */
export function resolvedLinkColor(d: Pick<ResumeDesign, "accentColor" | "linkColor">): string | null {
  if (d.linkColor === "text") return null;
  // Grays and near-black (classic, compact, minimal) would look like plain text.
  return chroma(d.accentColor) < 45 && luminance(d.accentColor) < 0.25 ? "#1d4ed8" : d.accentColor;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How colorful the color is, 0 (gray) to 255. */
function chroma(hex: string): number {
  const [r, g, b] = rgb(hex);
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** The color mixed with white: 0.1 gives a light tint. Returns "#rrggbb". */
export function tint(hex: string, amount: number): string {
  return `#${rgb(hex)
    .map((v) => Math.round(255 - (255 - v) * amount).toString(16).padStart(2, "0"))
    .join("")}`;
}
