import { CareerProfile, CareerSource, ResumeDesign, ResumeDocument, ResumeFormat, TemplateId } from "@/types/resume";
import { getStoredProfile } from "@/lib/storage";
import { normalizeBasics, normalizeSection } from "@/lib/resume/assemble";
import { ACCENT_COLORS, FONTS, TEMPLATES, designForTemplate } from "@/lib/resume/templates";
import { newId } from "@/lib/resume/text";
import { careerFromRules } from "./career";
import { getCareerProfile, saveCareerProfile } from "./store";

/** Resumes already uploaded on the Profile page, as career sources. */
export async function profileResumeSources(): Promise<CareerSource[]> {
  const profile = await getStoredProfile();
  return (profile.resumes || [])
    .filter((r) => (r.extractedText || "").length > 80)
    .map((r) => ({
      id: `profile-${r.id}`,
      kind: "profile-resume" as const,
      label: r.label || r.fileName,
      fileName: r.fileName,
      chars: r.extractedText.length,
      addedAt: r.uploadedAt,
      text: r.extractedText,
    }));
}

/** Returns the stored career profile, or a rule-based one built from the JobRadar profile. */
export async function ensureCareerProfile(): Promise<CareerProfile> {
  const existing = getCareerProfile();
  if (existing) return existing;
  const profile = await getStoredProfile();
  const career = careerFromRules(profile, await profileResumeSources(), "", null);
  return saveCareerProfile(career);
}

const TEMPLATE_IDS = new Set(TEMPLATES.map((t) => t.id));

export function sanitizeDesign(raw: unknown, fallbackTemplate: TemplateId = "classic"): ResumeDesign {
  const r = (raw || {}) as Partial<ResumeDesign>;
  const template = TEMPLATE_IDS.has(r.template as TemplateId) ? (r.template as TemplateId) : fallbackTemplate;
  const base = designForTemplate(template);
  const num = (v: unknown, min: number, max: number, def: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  return {
    template,
    fontFamily: r.fontFamily && r.fontFamily in FONTS ? r.fontFamily : base.fontFamily,
    fontSize: num(r.fontSize, 8, 13, base.fontSize),
    lineHeight: num(r.lineHeight, 1, 1.8, base.lineHeight),
    margin: num(r.margin, 6, 30, base.margin),
    sectionSpacing: num(r.sectionSpacing, 2, 24, base.sectionSpacing),
    accentColor: typeof r.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(r.accentColor) ? r.accentColor : base.accentColor || ACCENT_COLORS[0],
    paper: r.paper === "letter" ? "letter" : "a4",
    linkStyle: r.linkStyle === "url" ? "url" : "label",
    dateFormat: r.dateFormat === "MM/YYYY" || r.dateFormat === "YYYY" ? r.dateFormat : "MMM YYYY",
    headerAlign: r.headerAlign === "center" || r.headerAlign === "left" ? r.headerAlign : base.headerAlign,
  };
}

/** Validates a document coming from the editor. Server-owned fields are preserved from `existing`. */
export function sanitizeDocument(raw: unknown, existing: ResumeDocument): ResumeDocument {
  const r = (raw || {}) as Partial<ResumeDocument>;
  const format: ResumeFormat = r.format === "cv" ? "cv" : r.format === "resume" ? "resume" : existing.format;
  return {
    ...existing,
    name: typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 120) : existing.name,
    format,
    target: r.target && typeof r.target === "object" ? { ...existing.target, ...r.target, jobTitle: String(r.target.jobTitle || existing.target.jobTitle).slice(0, 160) } : existing.target,
    basics: r.basics ? normalizeBasics(r.basics) : existing.basics,
    sections: Array.isArray(r.sections)
      ? r.sections.map(normalizeSection).filter((s): s is NonNullable<typeof s> => s !== null)
      : existing.sections,
    design: r.design ? sanitizeDesign(r.design, existing.design.template) : existing.design,
    analysis: r.analysis !== undefined ? r.analysis : existing.analysis,
    unverifiedSkills: Array.isArray(r.unverifiedSkills) ? r.unverifiedSkills.map(String).slice(0, 20) : existing.unverifiedSkills,
  };
}

export function newDocumentShell(partial: Partial<ResumeDocument> & Pick<ResumeDocument, "target" | "basics" | "sections" | "format">): ResumeDocument {
  const now = new Date().toISOString();
  return {
    id: newId("res"),
    name: partial.name || `${partial.target.jobTitle || "Untitled"}${partial.target.company ? ` – ${partial.target.company}` : ""}`,
    format: partial.format,
    target: partial.target,
    analysis: partial.analysis ?? null,
    answers: partial.answers || [],
    basics: partial.basics,
    sections: partial.sections,
    design: partial.design || designForTemplate(partial.format === "cv" ? "academic" : "classic"),
    generatedBy: partial.generatedBy || "blank",
    aiModel: partial.aiModel ?? null,
    unverifiedSkills: partial.unverifiedSkills || [],
    createdAt: now,
    updatedAt: now,
  };
}
