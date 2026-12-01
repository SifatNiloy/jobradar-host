import { ResumeBasics, ResumeDesign, ResumeDocument, ResumeEntry, ResumeLink, ResumeSection } from "@/types/resume";

/**
 * What actually gets printed. The preview, the PDF, the Word file and the text export all go
 * through here, so hidden items and project placement behave the same everywhere.
 */

export interface PrintEntry extends ResumeEntry {
  /** Company projects listed under this job. */
  projects?: ResumeEntry[];
}

export interface PrintSection extends Omit<ResumeSection, "entries"> {
  entries?: PrintEntry[];
}

/** Compares names loosely: "Acme (formerly Beta Ltd)" and "ACME" are the same. */
export const nameSlug = (name?: string) => (name || "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");

/** List items worth printing: blanks and unfilled "Label:" rows of personal details are left out. */
export function printableItems(section: Pick<ResumeSection, "kind" | "items">): string[] {
  return (section.items || []).filter((i) => i.trim() && !(section.kind === "personal" && /:\s*$/.test(i)));
}

export function isEmptySection(s: ResumeSection) {
  return !s.text?.trim() && !s.entries?.length && !s.skillGroups?.some((g) => g.skills.length) && !printableItems(s).length;
}

export function printableSections(doc: Pick<ResumeDocument, "sections" | "design">): PrintSection[] {
  const sections: PrintSection[] = doc.sections
    .filter((s) => s.visible)
    .map((s) => ({ ...s, entries: s.entries?.filter((e) => !e.hidden).map((e): PrintEntry => ({ ...e })) }));

  const jobs = sections.filter((s) => s.kind === "experience").flatMap((s) => s.entries || []);
  const underJob = doc.design.projectPlacement === "under-job" && jobs.length > 0;

  for (const section of sections) {
    if (section.kind !== "workprojects") continue;
    if (underJob) {
      // Projects whose company matches a listed job move under it; the rest keep their own section.
      section.entries = (section.entries || []).filter((project) => {
        const company = nameSlug(project.organization);
        const job = company ? jobs.find((j) => nameSlug(j.organization) === company) : undefined;
        if (!job) return true;
        job.projects = [...(job.projects || []), project];
        return false;
      });
    }
    if (!doc.design.showProjectCompany) {
      section.entries = section.entries?.map((e) => ({ ...e, organization: undefined, orgUrl: undefined }));
    }
  }
  return sections.filter((s) => !isEmptySection(s));
}

export interface HeaderContent {
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ResumeLink[];
}

/** Header details after applying what the design and each link say to leave out. */
export function headerContent(basics: ResumeBasics, design: Pick<ResumeDesign, "hiddenContact">): HeaderContent {
  const show = (key: ResumeDesign["hiddenContact"][number]) => (design.hiddenContact.includes(key) ? "" : basics[key]);
  return {
    headline: show("headline"),
    email: show("email"),
    phone: show("phone"),
    location: show("location"),
    links: basics.links.filter((l) => l.url && !l.hidden),
  };
}
