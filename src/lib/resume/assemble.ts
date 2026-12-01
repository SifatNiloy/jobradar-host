import {
  CareerProfile,
  ResumeBasics,
  ResumeEntry,
  ResumeFormat,
  ResumeLink,
  ResumeSection,
  SectionKind,
  SkillGroup,
} from "@/types/resume";
import { DEFAULT_DECLARATION, DEFAULT_ORDER, SECTION_KINDS, SECTION_TITLES, getTemplate } from "./templates";
import { relevanceScore } from "./keywords";
import { defaultLinkLabel, detectLinkKind, newId, normalizeUrl } from "./text";
import { withProjectKinds } from "./projects";

export function emptyBasics(): ResumeBasics {
  return { name: "", headline: "", email: "", phone: "", location: "", links: [] };
}

export function emptyCareer(): CareerProfile {
  return {
    basics: emptyBasics(),
    summary: "",
    aboutMe: "",
    experience: [],
    workprojects: [],
    projects: [],
    education: [],
    skills: [],
    certifications: [],
    awards: [],
    publications: [],
    volunteer: [],
    training: [],
    memberships: [],
    personalDetails: [],
    references: [],
    languages: [],
    interests: [],
    facts: [],
    sources: [],
    builtWith: null,
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Normalizers — make untrusted (AI or client) data safe to store and render
// ---------------------------------------------------------------------------

const str = (v: unknown, max = 2000): string => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");
const strList = (v: unknown, maxItems = 40, maxLen = 400): string[] =>
  Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];

export function normalizeLink(raw: unknown): ResumeLink | null {
  const r = (raw || {}) as Record<string, unknown>;
  const url = normalizeUrl(str(r.url, 500));
  if (!url) return null;
  const kinds = ["linkedin", "github", "portfolio", "website", "scholar", "live", "other"];
  const kind = (kinds.includes(str(r.kind)) ? str(r.kind) : detectLinkKind(url)) as ResumeLink["kind"];
  return {
    id: str(r.id, 80) || newId("lnk"),
    url,
    kind,
    label: str(r.label, 60) || defaultLinkLabel(kind),
    ...(r.unverified ? { unverified: true } : {}),
    ...(r.hidden ? { hidden: true } : {}),
  };
}

const normalizeLinks = (v: unknown, max: number): ResumeLink[] =>
  (Array.isArray(v) ? v : []).map(normalizeLink).filter((l): l is ResumeLink => Boolean(l)).slice(0, max);

const PHOTO_RE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const spacing = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v !== 0 ? Math.min(60, Math.max(-12, v)) : undefined;

export function normalizeBasics(raw: unknown): ResumeBasics {
  const r = (raw || {}) as Record<string, unknown>;
  return {
    name: str(r.name, 120),
    headline: str(r.headline, 160),
    email: str(r.email, 160),
    phone: str(r.phone, 60),
    location: str(r.location, 120),
    links: normalizeLinks(r.links, 8),
    ...(typeof r.photo === "string" && r.photo.length < 600_000 && PHOTO_RE.test(r.photo) ? { photo: r.photo } : {}),
  };
}

function normalizeDate(v: unknown): string {
  const s = str(v, 40);
  if (!s) return "";
  if (/^(present|current|now|ongoing)$/i.test(s)) return "";
  const iso = s.match(/^(\d{4})(?:[-/](\d{1,2}))?/);
  if (iso) return iso[2] ? `${iso[1]}-${iso[2].padStart(2, "0")}` : iso[1];
  const named = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{4})$/);
  if (named) {
    const idx = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(named[1].slice(0, 3).toLowerCase());
    if (idx >= 0) return `${named[2]}-${String(idx + 1).padStart(2, "0")}`;
  }
  return s;
}

export function normalizeEntry(raw: unknown): ResumeEntry | null {
  const r = (raw || {}) as Record<string, unknown>;
  // AI output sometimes uses the field name that fits the section ("degree", "institution", ...).
  const title = str(r.title || r.degree || r.role || r.name, 200);
  const organization = str(r.organization || r.institution || r.company || r.school || r.issuer, 200);
  if (!title && !organization) return null;
  const endRaw = str(r.endDate, 40);
  const id = str(r.id, 80) || newId("ent");
  // Entries saved before multiple links existed had a single `url` / `urlLabel`.
  const legacy = str(r.url, 500) ? [{ id: `lnk-${id}`, url: r.url, label: r.urlLabel }] : [];
  const links = normalizeLinks(Array.isArray(r.links) ? r.links : legacy, 5);
  const orgUrl = normalizeUrl(str(r.orgUrl, 500));
  return {
    id,
    title,
    organization: organization || undefined,
    location: str(r.location, 120) || undefined,
    startDate: normalizeDate(r.startDate) || undefined,
    endDate: normalizeDate(r.endDate) || undefined,
    current: Boolean(r.current) || /^(present|current|now|ongoing)$/i.test(endRaw),
    orgUrl: orgUrl || undefined,
    links: links.length ? links : undefined,
    orgPlacement: r.orgPlacement === "same-line" || r.orgPlacement === "next-line" ? r.orgPlacement : undefined,
    spaceBefore: spacing(r.spaceBefore),
    pageBreakBefore: r.pageBreakBefore ? true : undefined,
    hidden: r.hidden ? true : undefined,
    summary: str(r.summary, 600) || undefined,
    bullets: strList(r.bullets, 12, 500),
    tags: strList(r.tags, 20, 60),
  };
}

export const normalizeEntries = (v: unknown, max = 30): ResumeEntry[] =>
  (Array.isArray(v) ? v : []).map(normalizeEntry).filter((e): e is ResumeEntry => Boolean(e)).slice(0, max);

export function normalizeSkillGroups(v: unknown): SkillGroup[] {
  return (Array.isArray(v) ? v : [])
    .map((g) => {
      const r = (g || {}) as Record<string, unknown>;
      return { id: str(r.id, 80) || newId("skg"), name: str(r.name, 60), skills: strList(r.skills, 40, 60) };
    })
    .filter((g) => g.skills.length > 0)
    .slice(0, 12);
}


export function normalizeSection(raw: unknown): ResumeSection | null {
  const r = (raw || {}) as Record<string, unknown>;
  const kind = SECTION_KINDS.includes(r.kind as SectionKind) ? (r.kind as SectionKind) : null;
  if (!kind) return null;
  return {
    id: str(r.id, 80) || newId("sec"),
    kind,
    title: str(r.title, 60) || SECTION_TITLES[kind],
    visible: r.visible !== false,
    text: str(r.text, 3000) || undefined,
    entries: r.entries !== undefined ? normalizeEntries(r.entries, 40) : undefined,
    skillGroups: r.skillGroups !== undefined ? normalizeSkillGroups(r.skillGroups) : undefined,
    items: r.items !== undefined ? strList(r.items, 40, 600) : undefined,
    spaceBefore: spacing(r.spaceBefore),
    pageBreakBefore: r.pageBreakBefore ? true : undefined,
  };
}

export function normalizeCareer(raw: unknown, previous?: CareerProfile): CareerProfile {
  const r = (raw || {}) as Record<string, unknown>;
  const base = previous || emptyCareer();
  return {
    ...base,
    basics: r.basics !== undefined ? normalizeBasics(r.basics) : base.basics,
    summary: r.summary !== undefined ? str(r.summary, 2000) : base.summary,
    aboutMe: r.aboutMe !== undefined ? str(r.aboutMe, 8000) : base.aboutMe,
    experience: r.experience !== undefined ? normalizeEntries(r.experience) : base.experience,
    workprojects: r.workprojects !== undefined ? normalizeEntries(r.workprojects) : base.workprojects || [],
    projects: r.projects !== undefined ? normalizeEntries(r.projects) : base.projects,
    education: r.education !== undefined ? normalizeEntries(r.education) : base.education,
    skills: r.skills !== undefined ? normalizeSkillGroups(r.skills) : base.skills,
    certifications: r.certifications !== undefined ? normalizeEntries(r.certifications) : base.certifications,
    awards: r.awards !== undefined ? normalizeEntries(r.awards) : base.awards,
    publications: r.publications !== undefined ? normalizeEntries(r.publications) : base.publications,
    volunteer: r.volunteer !== undefined ? normalizeEntries(r.volunteer) : base.volunteer,
    training: r.training !== undefined ? normalizeEntries(r.training) : base.training || [],
    memberships: r.memberships !== undefined ? normalizeEntries(r.memberships) : base.memberships || [],
    personalDetails: r.personalDetails !== undefined ? strList(r.personalDetails, 20, 300) : base.personalDetails || [],
    references: r.references !== undefined ? strList(r.references, 8, 600) : base.references || [],
    languages: r.languages !== undefined ? strList(r.languages, 15, 80) : base.languages,
    interests: r.interests !== undefined ? strList(r.interests, 15, 80) : base.interests,
    facts: Array.isArray(r.facts)
      ? (r.facts as Record<string, unknown>[])
          .map((f) => ({ id: str(f.id, 80) || newId("fact"), question: str(f.question, 400) || undefined, answer: str(f.answer, 2000), addedAt: str(f.addedAt, 40) || new Date().toISOString() }))
          .filter((f) => f.answer)
          .slice(0, 200)
      : base.facts,
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Rule-based assembly (no AI): pick and order content from the career profile
// ---------------------------------------------------------------------------

function sortByRecency(entries: ResumeEntry[]): ResumeEntry[] {
  const key = (e: ResumeEntry) => (e.current ? "9999" : e.endDate || e.startDate || "0000");
  return [...entries].sort((a, b) => key(b).localeCompare(key(a)));
}

function rankEntries(entries: ResumeEntry[], keywords: string[]): ResumeEntry[] {
  if (keywords.length === 0) return sortByRecency(entries);
  const scored = entries.map((e, i) => ({
    e,
    i,
    score: relevanceScore(`${e.title} ${e.organization || ""} ${e.summary || ""} ${e.bullets.join(" ")} ${(e.tags || []).join(" ")}`, keywords),
  }));
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((s) => s.e);
}

function rankBullets(bullets: string[], keywords: string[], max: number): string[] {
  if (keywords.length === 0) return bullets.slice(0, max);
  const kept = bullets
    .map((b, i) => ({ b, i, score: relevanceScore(b, keywords) + (/\d/.test(b) ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .sort((a, b) => a.i - b.i);
  return kept.map((k) => k.b);
}

function orderSkills(groups: SkillGroup[], keywords: string[]): SkillGroup[] {
  if (keywords.length === 0) return groups;
  return groups
    .map((g) => ({
      ...g,
      skills: [...g.skills].sort((a, b) => relevanceScore(b, keywords) - relevanceScore(a, keywords)),
    }))
    .sort((a, b) => relevanceScore(b.skills.join(" "), keywords) - relevanceScore(a.skills.join(" "), keywords));
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export interface AssembleOptions {
  format: ResumeFormat;
  keywords?: string[];
  order?: SectionKind[];
  templateId?: string;
}

/** Builds resume sections from the career profile without AI, ranking content by keyword relevance. */
export function assembleSections(career: CareerProfile, opts: AssembleOptions): ResumeSection[] {
  const keywords = opts.keywords || [];
  const isResume = opts.format === "resume";
  const template = getTemplate(opts.templateId);
  const order = withProjectKinds(opts.order?.length ? opts.order : template.preferredOrder || DEFAULT_ORDER[opts.format]);

  const experience = rankEntries(sortByRecency(career.experience), keywords)
    .slice(0, isResume ? 4 : 50)
    .map((e) => ({ ...clone(e), bullets: rankBullets(e.bullets, keywords, isResume ? 4 : 8) }));
  const pickProjects = (list: ResumeEntry[]) =>
    rankEntries(list, keywords)
      .slice(0, isResume ? 3 : 20)
      .map((e) => ({ ...clone(e), bullets: rankBullets(e.bullets, keywords, isResume ? 3 : 6) }));

  const byKind: Partial<Record<SectionKind, Omit<ResumeSection, "id" | "kind" | "title" | "visible">>> = {
    summary: { text: career.summary },
    experience: { entries: sortByRecency(experience) },
    workprojects: { entries: pickProjects(career.workprojects || []) },
    projects: { entries: pickProjects(career.projects) },
    education: { entries: sortByRecency(clone(career.education)) },
    skills: { skillGroups: orderSkills(clone(career.skills), keywords) },
    certifications: { entries: clone(career.certifications).slice(0, isResume ? 4 : 30) },
    awards: { entries: clone(career.awards).slice(0, isResume ? 3 : 30) },
    publications: { entries: clone(career.publications) },
    volunteer: { entries: isResume ? [] : clone(career.volunteer) },
    languages: { items: [...career.languages] },
    interests: { items: isResume ? [] : [...career.interests] },
    training: { entries: isResume ? [] : clone(career.training || []) },
    memberships: { entries: isResume ? [] : clone(career.memberships || []) },
    personal: { items: isResume ? [] : [...(career.personalDetails || [])] },
    references: { items: isResume ? [] : [...(career.references || [])] },
    declaration: { text: !isResume && (career.personalDetails || []).length ? DEFAULT_DECLARATION : "" },
  };

  const sections: ResumeSection[] = [];
  for (const kind of order) {
    const content = byKind[kind];
    if (!content) continue;
    const empty =
      !content.text && !(content.entries?.length) && !(content.skillGroups?.length) && !(content.items?.length);
    if (empty) continue;
    sections.push({ id: newId("sec"), kind, title: SECTION_TITLES[kind], visible: true, ...content });
  }
  return plainProjectsTitle(sections);
}

/** With only one project section, "Projects" is the standard heading. */
export function plainProjectsTitle(sections: ResumeSection[]): ResumeSection[] {
  if (sections.some((s) => s.kind === "workprojects")) return sections;
  return sections.map((s) => (s.kind === "projects" && s.title === SECTION_TITLES.projects ? { ...s, title: "Projects" } : s));
}

/**
 * Gives a CV its Personal Details, References and Declaration sections when they are missing, ready
 * to fill in. Detail rows without a value are not printed.
 */
export function withCvDetails(sections: ResumeSection[]): ResumeSection[] {
  const out = [...sections];
  for (const kind of ["personal", "references", "declaration"] as const) {
    if (out.some((s) => s.kind === kind)) continue;
    const base = { id: newId("sec"), kind, title: SECTION_TITLES[kind], visible: true };
    if (kind === "declaration") out.push({ ...base, text: DEFAULT_DECLARATION });
    else out.push({ ...base, items: kind === "personal" ? ["Date of Birth:", "Nationality:", "Present Address:"] : ["Available on request."] });
  }
  return out;
}
