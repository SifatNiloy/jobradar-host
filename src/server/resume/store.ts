import { CareerProfile, ResumeDocument, ResumeDocumentSummary } from "@/types/resume";
import { dataFile, readJson, updateJson, writeJson } from "@/server/json-store";
import { analyzeAts } from "@/lib/resume/ats";
import { emptyCareer, normalizeBasics, normalizeCareer, normalizeSection } from "@/lib/resume/assemble";
import { sanitizeDesign } from "@/lib/resume/design";
import { LinkChanges, RemovedLinks, applyLinkChanges, hasChanges, removeLinks } from "@/lib/resume/links";
import { ProjectKind, moveCareerLink, moveDocumentLink } from "@/lib/resume/projects";

const CAREER_FILE = () => dataFile("career_profile.json");
const RESUMES_FILE = () => dataFile("resumes.json");

export function getCareerProfile(): CareerProfile | null {
  const value = readJson<CareerProfile | null>(CAREER_FILE(), () => null).value;
  if (!value) return null;
  // Fills in fields added since the file was written and upgrades old single links.
  const copy = structuredClone(value);
  return { ...normalizeCareer(copy, { ...emptyCareer(), ...copy }), sources: copy.sources || [], updatedAt: copy.updatedAt };
}

function upgradeDocument(raw: ResumeDocument): ResumeDocument {
  const doc = structuredClone(raw);
  return {
    ...doc,
    basics: normalizeBasics(doc.basics),
    sections: doc.sections.map(normalizeSection).filter((s): s is NonNullable<typeof s> => s !== null),
    design: sanitizeDesign(doc.design),
  };
}

export function saveCareerProfile(profile: CareerProfile): CareerProfile {
  profile.updatedAt = new Date().toISOString();
  writeJson(CAREER_FILE(), profile);
  return profile;
}

function allDocuments(): ResumeDocument[] {
  const value = readJson<ResumeDocument[]>(RESUMES_FILE(), () => []).value;
  return Array.isArray(value) ? value : [];
}

export function listResumeSummaries(): ResumeDocumentSummary[] {
  return allDocuments()
    .map(upgradeDocument)
    .map((d) => ({
      id: d.id,
      name: d.name,
      format: d.format,
      generatedBy: d.generatedBy,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      targetTitle: d.target.jobTitle,
      company: d.target.company,
      template: d.design.template,
      atsScore: analyzeAts(d, d.analysis?.keywords).score,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getResumeDocument(id: string): ResumeDocument | null {
  const doc = allDocuments().find((d) => d.id === id);
  return doc ? upgradeDocument(doc) : null;
}

/** Copies link edits to every other saved document, and deletes links removed from the career profile. */
export function spreadLinks(changes: LinkChanges, options: { except?: string; removed?: RemovedLinks } = {}): number {
  const removed = options.removed;
  const removing = Boolean(removed && (removed.ids.size || removed.urls.size || removed.orgKeys.size));
  if (!hasChanges(changes) && !removing) return 0;
  let updated = 0;
  updateJson<ResumeDocument[]>(RESUMES_FILE(), () => [], (docs) => {
    return (Array.isArray(docs) ? docs : []).map((raw) => {
      if (raw.id === options.except) return raw;
      const doc = upgradeDocument(raw);
      const dropped = removing ? removeLinks(doc, removed!) : false;
      const applied = applyLinkChanges(doc, changes);
      if (!dropped && !applied) return raw;
      updated++;
      return doc;
    });
  });
  return updated;
}

/** Moves a header link onto a project, in the career profile and in every resume that shows it. */
export function moveLinkToProject(url: string, kind: ProjectKind, organization?: string) {
  const career = getCareerProfile();
  const project = career ? moveCareerLink(career, url, kind, organization) : null;
  if (career && project) saveCareerProfile(career);

  let documentsUpdated = 0;
  updateJson<ResumeDocument[]>(RESUMES_FILE(), () => [], (docs) =>
    (Array.isArray(docs) ? docs : []).map((raw) => {
      const doc = upgradeDocument(raw);
      if (!moveDocumentLink(doc, url, kind, organization, project)) return raw;
      documentsUpdated++;
      return { ...doc, updatedAt: new Date().toISOString() };
    })
  );
  return { career, documentsUpdated, moved: Boolean(project) || documentsUpdated > 0 };
}

export function saveResumeDocument(doc: ResumeDocument): ResumeDocument {
  doc.updatedAt = new Date().toISOString();
  updateJson<ResumeDocument[]>(RESUMES_FILE(), () => [], (docs) => {
    const list = Array.isArray(docs) ? docs : [];
    const idx = list.findIndex((d) => d.id === doc.id);
    if (idx >= 0) list[idx] = doc;
    else list.unshift(doc);
    return list;
  });
  return doc;
}

export function deleteResumeDocument(id: string): boolean {
  let removed = false;
  updateJson<ResumeDocument[]>(RESUMES_FILE(), () => [], (docs) => {
    const list = Array.isArray(docs) ? docs : [];
    const next = list.filter((d) => d.id !== id);
    removed = next.length !== list.length;
    return next;
  });
  return removed;
}
