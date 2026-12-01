import { CareerProfile, CareerSource, ResumeDocument, ResumeFormat } from "@/types/resume";
import { getStoredProfile } from "@/lib/storage";
import { normalizeBasics, normalizeSection } from "@/lib/resume/assemble";
import { sanitizeDesign } from "@/lib/resume/design";
import { applyLinkChanges, careerAsHolder, diffLinks, hasChanges } from "@/lib/resume/links";
import { defaultTemplate, designForTemplate } from "@/lib/resume/templates";
import { newId } from "@/lib/resume/text";
import { careerFromRules } from "./career";
import { getCareerProfile, saveCareerProfile, spreadLinks } from "./store";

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

export { sanitizeDesign };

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
    design: partial.design || designForTemplate(defaultTemplate(partial.format)),
    generatedBy: partial.generatedBy || "blank",
    aiModel: partial.aiModel ?? null,
    unverifiedSkills: partial.unverifiedSkills || [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Saves addresses added or edited in a document to the career profile and copies them to the other
 * documents, so each link only has to be typed once.
 */
export function rememberLinks(previous: ResumeDocument | null, next: ResumeDocument) {
  const before = previous || { basics: { ...next.basics, links: [] }, sections: [] };
  const changes = diffLinks(before, next);
  if (!hasChanges(changes)) return;
  const career = getCareerProfile();
  if (career && applyLinkChanges(careerAsHolder(career), changes)) saveCareerProfile(career);
  spreadLinks(changes, { except: next.id });
}
