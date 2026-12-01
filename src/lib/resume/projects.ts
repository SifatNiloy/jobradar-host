import { CareerProfile, ResumeDocument, ResumeEntry, ResumeLink, ResumeSection } from "@/types/resume";
import { nameSlug } from "./layout";
import { urlKey } from "./links";
import { SECTION_TITLES } from "./templates";
import { newId } from "./text";

/**
 * The two kinds of project: "workprojects" were built at a company, "projects" are your own.
 * The header is for profile links only, so a project address found there is moved onto its project.
 */

export type ProjectKind = "workprojects" | "projects";
export const PROJECT_KINDS: ProjectKind[] = ["workprojects", "projects"];
export const isProjectKind = (kind: string): kind is ProjectKind => PROJECT_KINDS.includes(kind as ProjectKind);
export const otherProjectKind = (kind: ProjectKind): ProjectKind => (kind === "projects" ? "workprojects" : "projects");

/** Sites that are about the person, so a link to them belongs in the header. */
const PROFILE_SITE =
  /portfolio|website|blog|personal|resume|kaggle|leetcode|hackerrank|codeforces|codechef|medium|dev\.to|behance|dribbble|stack ?overflow|hugging ?face|researchgate|orcid|youtube|facebook|twitter|\bx\.com|telegram|whatsapp/i;

/** True for a header link that looks like it points at a project, product or company. */
export function looksLikeProjectLink(link: ResumeLink): boolean {
  if (["linkedin", "github", "portfolio", "scholar"].includes(link.kind)) return false;
  return !PROFILE_SITE.test(`${link.label} ${link.url}`);
}

/** The text a header link gets once it sits beside its project title. */
function entryLinkLabel(link: ResumeLink, title: string): string {
  if (link.label && nameSlug(link.label) !== nameSlug(title)) return link.label;
  return link.kind === "live" ? "Live preview" : link.kind === "github" ? "GitHub" : "Website";
}

type ProjectLists = Record<ProjectKind, ResumeEntry[]>;

/**
 * Puts a link on the project it names, moving that project to `kind` (or creating it from
 * `template`). Mutates `lists`.
 */
function placeProject(lists: ProjectLists, link: ResumeLink, kind: ProjectKind, organization?: string, template?: ResumeEntry): ResumeEntry {
  const name = nameSlug(link.label);
  const matches = (e: ResumeEntry) =>
    (name && nameSlug(e.title) === name) || (e.links || []).some((l) => urlKey(l.url) === urlKey(link.url));

  let entry: ResumeEntry | undefined;
  for (const list of [kind, otherProjectKind(kind)]) {
    const i = lists[list].findIndex(matches);
    if (i === -1) continue;
    entry = lists[list][i];
    if (list !== kind) {
      lists[list].splice(i, 1);
      lists[kind].push(entry);
      // The old context ("Personal / Educational") no longer applies after a change of kind.
      entry.organization = undefined;
    }
    break;
  }
  if (!entry) {
    entry = template ? structuredClone(template) : { id: newId("ent"), title: link.label || "Project", bullets: [] };
    lists[kind].push(entry);
  }
  if (organization !== undefined) entry.organization = organization || undefined;
  else if (template?.organization) entry.organization = template.organization;

  const links = entry.links || [];
  if (!links.some((l) => urlKey(l.url) === urlKey(link.url))) {
    entry.links = [...links, { ...link, label: entryLinkLabel(link, entry.title), hidden: undefined }];
  }
  return entry;
}

/** Moves one header link of the career profile onto a project. Returns the project, or null. */
export function moveCareerLink(career: CareerProfile, url: string, kind: ProjectKind, organization?: string): ResumeEntry | null {
  const link = career.basics.links.find((l) => urlKey(l.url) === urlKey(url));
  if (!link) return null;
  career.basics.links = career.basics.links.filter((l) => urlKey(l.url) !== urlKey(url));
  return placeProject(career, link, kind, organization);
}

/** Where a missing project section goes: right after the work it belongs with. */
function insertAt(sections: ResumeSection[], kind: ProjectKind): number {
  const after = kind === "workprojects" ? ["experience"] : ["workprojects", "experience"];
  for (const k of after) {
    const i = sections.findIndex((s) => s.kind === k);
    if (i >= 0) return i + 1;
  }
  const other = sections.findIndex((s) => s.kind === otherProjectKind(kind));
  if (other >= 0) return other;
  return sections[0]?.kind === "summary" ? 1 : 0;
}

/** Finds or creates the section for a project kind. Mutates `sections`. */
export function ensureProjectSection(sections: ResumeSection[], kind: ProjectKind): ResumeSection {
  let section = sections.find((s) => s.kind === kind);
  if (!section) {
    section = { id: newId("sec"), kind, title: SECTION_TITLES[kind], visible: true, entries: [] };
    sections.splice(insertAt(sections, kind), 0, section);
  }
  // With two project sections, a plain "Projects" heading no longer says which is which.
  const personal = sections.find((s) => s.kind === "projects");
  if (personal?.title === "Projects" && sections.some((s) => s.kind === "workprojects")) personal.title = SECTION_TITLES.projects;
  return section;
}

/** Moves one header link of a resume onto a project section (mutates `doc`). */
export function moveDocumentLink(
  doc: Pick<ResumeDocument, "basics" | "sections">,
  url: string,
  kind: ProjectKind,
  organization?: string,
  template?: ResumeEntry | null
): boolean {
  const link = doc.basics.links.find((l) => urlKey(l.url) === urlKey(url));
  if (!link) return false;
  doc.basics.links = doc.basics.links.filter((l) => urlKey(l.url) !== urlKey(url));
  ensureProjectSection(doc.sections, kind);
  const listOf = (k: ProjectKind) => [...(doc.sections.find((s) => s.kind === k)?.entries || [])];
  const lists: ProjectLists = { workprojects: listOf("workprojects"), projects: listOf("projects") };
  placeProject(lists, link, kind, organization, template || undefined);
  for (const k of PROJECT_KINDS) {
    const section = doc.sections.find((s) => s.kind === k);
    if (section) section.entries = lists[k];
  }
  // Drop a project section the move left empty.
  const other = otherProjectKind(kind);
  doc.sections = doc.sections.filter((s) => !(s.kind === other && !s.entries?.length && !s.text));
  return true;
}

/** Moves a project entry between the "company" and "personal" sections of a resume. */
export function switchProjectKind(sections: ResumeSection[], from: ProjectKind, entryId: string): ResumeSection[] {
  const copy = sections.map((s) => ({ ...s, entries: s.entries ? [...s.entries] : s.entries }));
  const source = copy.find((s) => s.kind === from && s.entries?.some((e) => e.id === entryId));
  const entry = source?.entries?.find((e) => e.id === entryId);
  if (!source || !entry) return sections;
  source.entries = source.entries!.filter((e) => e.id !== entryId);
  const target = ensureProjectSection(copy, otherProjectKind(from));
  target.entries = [...(target.entries || []), entry];
  return copy.filter((s) => !(s.id === source.id && !s.entries?.length && !s.text));
}

/** Puts AI-written projects back in the right section and restores the company from the profile. */
export function sortProjects(sections: ResumeSection[], career: CareerProfile): ResumeSection[] {
  let out = sections;
  for (const kind of PROJECT_KINDS) {
    const mine = new Set((career[kind] || []).map((e) => nameSlug(e.title)));
    const theirs = new Set((career[otherProjectKind(kind)] || []).map((e) => nameSlug(e.title)));
    for (const entry of out.filter((s) => s.kind === kind).flatMap((s) => s.entries || [])) {
      const name = nameSlug(entry.title);
      if (theirs.has(name) && !mine.has(name)) out = switchProjectKind(out, kind, entry.id);
    }
  }
  return out.map((s) =>
    s.kind !== "workprojects"
      ? s
      : { ...s, entries: s.entries?.map((e) => ({ ...e, organization: career.workprojects.find((c) => nameSlug(c.title) === nameSlug(e.title))?.organization || e.organization })) }
  );
}

/** Section order for writing a resume, with company projects listed even if the order predates them. */
export function withProjectKinds<T extends string>(order: T[]): (T | "workprojects")[] {
  if (order.includes("workprojects" as T)) return order;
  const out: (T | "workprojects")[] = [...order];
  const experience = out.indexOf("experience" as T);
  const projects = out.indexOf("projects" as T);
  out.splice(experience >= 0 ? experience + 1 : projects >= 0 ? projects : out.length, 0, "workprojects");
  return out;
}

/** Keeps each project in the list the candidate sorted it into, after an AI rebuild of the profile. */
export function keepProjectKinds(next: CareerProfile, previous: CareerProfile) {
  for (const kind of PROJECT_KINDS) {
    const other = otherProjectKind(kind);
    const mine = new Set(previous[kind].map((e) => nameSlug(e.title)).filter(Boolean));
    const theirs = new Set(previous[other].map((e) => nameSlug(e.title)).filter(Boolean));
    const misplaced = next[other].filter((e) => mine.has(nameSlug(e.title)) && !theirs.has(nameSlug(e.title)));
    if (!misplaced.length) continue;
    next[other] = next[other].filter((e) => !misplaced.includes(e));
    next[kind] = [...next[kind].filter((e) => !misplaced.some((m) => nameSlug(m.title) === nameSlug(e.title))), ...misplaced];
  }
}
