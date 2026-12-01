import { CareerProfile, ResumeBasics, ResumeEntry, ResumeLink, ResumeSection, SectionKind } from "@/types/resume";
import { isCompleteUrl, shortUrl } from "./text";

/**
 * Saved links. The career profile is the single store of your addresses: links typed in any resume
 * are remembered there, copied to your other resumes, and attached to every new one.
 */

export interface LinkHolder {
  basics: ResumeBasics;
  sections: Pick<ResumeSection, "kind" | "entries">[];
}

const CAREER_LISTS = [
  "experience", "workprojects", "projects", "education", "certifications", "awards", "publications", "volunteer", "training", "memberships",
] as const;

/** The career profile viewed as a document. Entry objects are shared, so changes apply to the profile. */
export function careerAsHolder(career: CareerProfile): LinkHolder {
  return { basics: career.basics, sections: CAREER_LISTS.map((kind) => ({ kind, entries: career[kind] || [] })) };
}

const BY_ORGANIZATION: SectionKind[] = ["experience", "volunteer", "teaching", "research", "leadership", "education"];

/** Identifies "the same job / project / degree" across documents. */
export function entryKey(kind: SectionKind, entry: ResumeEntry): string {
  // A project keeps its links when it changes between company and personal.
  const group = kind === "leadership" ? "volunteer" : kind === "workprojects" ? "projects" : kind;
  const name = BY_ORGANIZATION.includes(kind) ? entry.organization || entry.title : entry.title || entry.organization || "";
  const slug = (name || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
  return slug ? `${group}:${slug}` : "";
}

export const urlKey = (url: string) => shortUrl(url || "").toLowerCase();

/** Header link kinds a person normally has only one of. */
const UNIQUE_KINDS = new Set<ResumeLink["kind"]>(["linkedin", "github", "portfolio", "scholar"]);

function findLink(list: ResumeLink[], link: ResumeLink, header: boolean): number {
  let i = list.findIndex((l) => l.id === link.id);
  if (i >= 0) return i;
  i = list.findIndex((l) => urlKey(l.url) === urlKey(link.url));
  if (i >= 0) return i;
  if (header) return UNIQUE_KINDS.has(link.kind) ? list.findIndex((l) => l.kind === link.kind) : -1;
  return list.findIndex((l) => l.kind === link.kind && l.label.toLowerCase() === link.label.toLowerCase());
}

function upsert(list: ResumeLink[], link: ResumeLink, header: boolean): boolean {
  const i = findLink(list, link, header);
  if (i === -1) {
    list.push({ ...link, hidden: undefined });
    return true;
  }
  const current = list[i];
  if (current.url === link.url && current.label === link.label && Boolean(current.unverified) === Boolean(link.unverified)) return false;
  // Whether a link is shown is chosen per resume, so that choice stays.
  list[i] = { ...link, id: current.id, hidden: current.hidden };
  return true;
}

export interface LinkChanges {
  header: ResumeLink[];
  entries: { key: string; links: ResumeLink[]; orgUrl?: string }[];
}

const sameLink = (a: ResumeLink | undefined, b: ResumeLink) =>
  Boolean(a) && a!.url === b.url && a!.label === b.label && Boolean(a!.unverified) === Boolean(b.unverified);

/** Links that were added or edited between two versions (removals are not included). */
export function diffLinks(previous: LinkHolder, next: LinkHolder): LinkChanges {
  const usable = (l: ResumeLink) => Boolean(l.url) && isCompleteUrl(l.url);
  const header = next.basics.links.filter((l) => usable(l) && !sameLink(previous.basics.links.find((p) => p.id === l.id), l));

  const before = new Map<string, ResumeEntry>();
  for (const s of previous.sections) for (const e of s.entries || []) before.set(e.id, e);

  const entries: LinkChanges["entries"] = [];
  for (const section of next.sections) {
    for (const entry of section.entries || []) {
      const key = entryKey(section.kind, entry);
      if (!key) continue;
      const old = before.get(entry.id);
      const links = (entry.links || []).filter((l) => usable(l) && !sameLink(old?.links?.find((p) => p.id === l.id), l));
      const orgUrl = entry.orgUrl && entry.orgUrl !== old?.orgUrl && isCompleteUrl(entry.orgUrl) ? entry.orgUrl : undefined;
      if (links.length || orgUrl) entries.push({ key, links, orgUrl });
    }
  }
  return { header, entries };
}

export const hasChanges = (c: LinkChanges) => c.header.length > 0 || c.entries.length > 0;

/** Copies changed links into another document or the career profile (mutates `target`). */
export function applyLinkChanges(target: LinkHolder, changes: LinkChanges): boolean {
  let changed = false;
  for (const link of changes.header) changed = upsert(target.basics.links, link, true) || changed;
  for (const change of changes.entries) {
    for (const section of target.sections) {
      for (const entry of section.entries || []) {
        if (entryKey(section.kind, entry) !== change.key) continue;
        if (change.orgUrl && entry.orgUrl !== change.orgUrl) {
          entry.orgUrl = change.orgUrl;
          changed = true;
        }
        if (change.links.length) {
          const links = [...(entry.links || [])];
          let touched = false;
          for (const link of change.links) touched = upsert(links, link, false) || touched;
          if (touched) {
            entry.links = links;
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}

export interface RemovedLinks {
  ids: Set<string>;
  urls: Set<string>;
  orgKeys: Set<string>;
}

const allLinks = (h: LinkHolder) => [...h.basics.links, ...h.sections.flatMap((s) => (s.entries || []).flatMap((e) => e.links || []))];

/** Links and company websites deleted between two versions of the career profile. */
export function removedLinks(previous: LinkHolder, next: LinkHolder): RemovedLinks {
  const kept = allLinks(next);
  const keptIds = new Set(kept.map((l) => l.id));
  const keptUrls = new Set(kept.map((l) => urlKey(l.url)));
  const gone = allLinks(previous).filter((l) => !keptIds.has(l.id));

  const nextById = new Map<string, ResumeEntry>();
  for (const s of next.sections) for (const e of s.entries || []) nextById.set(e.id, e);
  const orgKeys = new Set<string>();
  for (const s of previous.sections) {
    for (const e of s.entries || []) {
      const now = nextById.get(e.id);
      if (e.orgUrl && now && !now.orgUrl) orgKeys.add(entryKey(s.kind, now));
    }
  }
  return {
    ids: new Set(gone.map((l) => l.id)),
    urls: new Set(gone.map((l) => urlKey(l.url)).filter((u) => !keptUrls.has(u))),
    orgKeys,
  };
}

/** Deletes removed links from a document (mutates `target`). */
export function removeLinks(target: LinkHolder, removed: RemovedLinks): boolean {
  let changed = false;
  const keep = (l: ResumeLink) => !removed.ids.has(l.id) && !removed.urls.has(urlKey(l.url));
  const header = target.basics.links.filter(keep);
  if (header.length !== target.basics.links.length) {
    target.basics.links = header;
    changed = true;
  }
  for (const s of target.sections) {
    for (const e of s.entries || []) {
      const links = (e.links || []).filter(keep);
      if (links.length !== (e.links || []).length) {
        e.links = links;
        changed = true;
      }
      if (e.orgUrl && removed.orgKeys.has(entryKey(s.kind, e))) {
        delete e.orgUrl;
        changed = true;
      }
    }
  }
  return changed;
}

/** Adds the links saved on matching entries of `source` to freshly written sections. */
export function attachSavedLinks<T extends Pick<ResumeSection, "kind" | "entries">>(sections: T[], source: LinkHolder): T[] {
  const saved = new Map<string, { links: ResumeLink[]; orgUrl?: string }>();
  for (const s of source.sections) {
    for (const e of s.entries || []) {
      const key = entryKey(s.kind, e);
      if (!key || (!e.links?.length && !e.orgUrl)) continue;
      const found = saved.get(key) || { links: [] };
      for (const l of e.links || []) upsert(found.links, l, false);
      found.orgUrl ||= e.orgUrl;
      saved.set(key, found);
    }
  }
  return sections.map((s) => ({
    ...s,
    entries: s.entries?.map((e) => {
      const match = saved.get(entryKey(s.kind, e));
      if (!match) return e;
      const links = [...(e.links || [])];
      for (const l of match.links) if (findLink(links, l, false) === -1) links.push({ ...l });
      return { ...e, orgUrl: e.orgUrl || match.orgUrl, links: links.length ? links : undefined };
    }),
  }));
}
