import { CareerProfile, ResumeDocument, ResumeDocumentSummary } from "@/types/resume";
import { dataFile, readJson, updateJson, writeJson } from "@/server/json-store";
import { analyzeAts } from "@/lib/resume/ats";

const CAREER_FILE = dataFile("career_profile.json");
const RESUMES_FILE = dataFile("resumes.json");

export function getCareerProfile(): CareerProfile | null {
  const value = readJson<CareerProfile | null>(CAREER_FILE, () => null).value;
  return value ? structuredClone(value) : null;
}

export function saveCareerProfile(profile: CareerProfile): CareerProfile {
  profile.updatedAt = new Date().toISOString();
  writeJson(CAREER_FILE, profile);
  return profile;
}

function allDocuments(): ResumeDocument[] {
  const value = readJson<ResumeDocument[]>(RESUMES_FILE, () => []).value;
  return Array.isArray(value) ? value : [];
}

export function listResumeSummaries(): ResumeDocumentSummary[] {
  return allDocuments()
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
  return doc ? structuredClone(doc) : null;
}

export function saveResumeDocument(doc: ResumeDocument): ResumeDocument {
  doc.updatedAt = new Date().toISOString();
  updateJson<ResumeDocument[]>(RESUMES_FILE, () => [], (docs) => {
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
  updateJson<ResumeDocument[]>(RESUMES_FILE, () => [], (docs) => {
    const list = Array.isArray(docs) ? docs : [];
    const next = list.filter((d) => d.id !== id);
    removed = next.length !== list.length;
    return next;
  });
  return removed;
}
