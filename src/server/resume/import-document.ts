import { CareerProfile, CareerSource, ResumeBasics, ResumeFormat, ResumeSection, SectionKind } from "@/types/resume";
import { emptyBasics, normalizeBasics, normalizeSection } from "@/lib/resume/assemble";
import { attachSavedLinks, careerAsHolder, urlKey } from "@/lib/resume/links";
import { ENTRY_KINDS, LIST_KINDS, SECTION_KINDS, SECTION_TITLES } from "@/lib/resume/templates";
import { newId } from "@/lib/resume/text";
import { aiJson } from "./ai";
import { careerFromRules, mergeHeaderLinks } from "./career";

/**
 * Turns an uploaded resume into an editable document that keeps its content as written. Nothing is
 * tailored here; that is what "New tailored resume" does.
 */

const HEADINGS: [RegExp, SectionKind][] = [
  [/^(professional )?(summary|profile|objective|career objective|about( me)?)$/i, "summary"],
  [/^((work|professional|employment) )?(experience|history)$/i, "experience"],
  [/^(professional|company|work|client) projects?( experience)?$/i, "workprojects"],
  [/^((personal|academic|key|selected) )?projects?( experience)?$/i, "projects"],
  [/^(education|academic (background|qualifications?))$/i, "education"],
  [/^((technical|core|key) )?(skills|competencies)( .*)?$/i, "custom"],
  [/^(certifications?|licenses.*)$/i, "certifications"],
  [/^(training|courses).*$/i, "training"],
  [/^(awards|achievements|honou?rs).*$/i, "awards"],
  [/^publications?$/i, "publications"],
  [/^languages?$/i, "languages"],
  [/^(interests|hobbies)$/i, "interests"],
  [/^references?$/i, "references"],
  [/^personal (details|information)$/i, "personal"],
  [/^declaration$/i, "declaration"],
];

/** Used when AI is unavailable: splits the text at recognised headings and keeps the lines. */
function splitByHeadings(text: string): ResumeSection[] {
  const body = text.replace(/^HYPERLINKS EMBEDDED[^\n]*\n(- [^\n]*\n)*/m, "");
  const sections: { kind: SectionKind; title: string; lines: string[] }[] = [];
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.length < 40 ? HEADINGS.find(([re]) => re.test(line.replace(/:$/, ""))) : undefined;
    if (heading) {
      const title = heading[1] === "custom" ? "Skills" : SECTION_TITLES[heading[1]];
      sections.push({ kind: heading[1], title, lines: [] });
    } else if (sections.length) {
      sections[sections.length - 1].lines.push(line.replace(/^[•▪◦*-]\s*/, ""));
    }
  }
  if (!sections.length) sections.push({ kind: "custom", title: "Content", lines: body.split("\n").filter((l) => l.trim()) });
  return sections
    .filter((s) => s.lines.length)
    .map((s) => {
      const base = { id: newId("sec"), title: s.title, visible: true };
      if (s.kind === "summary" || s.kind === "declaration") return { ...base, kind: s.kind, text: s.lines.join(" ") };
      if (LIST_KINDS.includes(s.kind)) return { ...base, kind: s.kind, items: s.lines };
      if (ENTRY_KINDS.includes(s.kind)) {
        return { ...base, kind: s.kind, entries: [{ id: newId("ent"), title: s.lines[0], bullets: s.lines.slice(1) }] };
      }
      return { ...base, kind: "custom" as const, text: s.lines.join("\n") };
    });
}

export async function documentFromSource(
  source: CareerSource,
  format: ResumeFormat,
  career: CareerProfile | null
): Promise<{ basics: ResumeBasics; sections: ResumeSection[]; usedAI: boolean; model?: string }> {
  const text = source.text.slice(0, 40000);
  const prompt = `Transcribe this resume into structured JSON EXACTLY as written. This is a conversion, not a rewrite: keep every
section, entry, bullet, number and wording, in the original order. Do not summarise, improve, add or drop anything. Fix only
broken line wrapping and spacing from text extraction.

Section kinds: ${SECTION_KINDS.join(", ")}. Use "custom" for anything else and keep its original heading as the title.
Skills go in skillGroups. Languages, interests, competencies, references and personal details ("Label: value") go in items.
Use "workprojects" only for projects the resume shows were built for an employer (e.g. headed Professional or Company Projects),
with organization set to that employer. Other projects use "projects".

Links: use ONLY addresses that literally appear in the text (see the "HYPERLINKS EMBEDDED IN THIS DOCUMENT" list; its line text
tells you which entry each belongs to). Never guess an address. basics.links holds only the candidate's own profile pages
(LinkedIn, GitHub, portfolio, personal website); project, product, company or credential links go on that entry.

RESUME:
${text}

Return ONLY JSON:
{
  "basics": { "name": "", "headline": "", "email": "", "phone": "", "location": "", "links": [{ "label": "", "url": "", "kind": "linkedin|github|portfolio|website|other" }] },
  "sections": [
    { "kind": "summary", "title": "Summary", "text": "" },
    { "kind": "experience", "title": "Experience", "entries": [{ "title": "", "organization": "", "orgUrl": "", "location": "", "startDate": "YYYY-MM", "endDate": "", "current": false, "summary": "", "bullets": [""], "tags": [""], "links": [{ "label": "", "url": "", "kind": "live|github|website|other" }] }] },
    { "kind": "skills", "title": "Skills", "skillGroups": [{ "name": "", "skills": [""] }] },
    { "kind": "languages", "title": "Languages", "items": [""] }
  ]
}`;

  const result = await aiJson<{ basics?: unknown; sections?: unknown[] }>(prompt, { maxTokens: 14000, temperature: 0.1, timeoutMs: 120_000 });
  const rules = careerFromRules(null, [source], "", null).basics;
  const lower = text.toLowerCase();
  const grounded = (url: string) => lower.includes(urlKey(url));

  const hasContent = (s: ResumeSection) => Boolean(s.text || s.entries?.length || s.skillGroups?.length || s.items?.length);
  const written = (result?.data?.sections || []).map(normalizeSection).filter((s): s is ResumeSection => s !== null);
  const usedAI = written.filter(hasContent).length >= 2;
  let sections: ResumeSection[];
  if (!usedAI) {
    sections = splitByHeadings(text);
  } else {
    // Never lose a section: if the AI returned one empty, take its lines straight from the file.
    const plain = written.every(hasContent) ? [] : splitByHeadings(text);
    sections = written.flatMap((s) => {
      if (hasContent(s)) return [s];
      const raw = plain.find((p) => p.kind === s.kind);
      return raw ? [raw] : [];
    });
  }
  sections = sections.map((s) => ({
    ...s,
    entries: s.entries?.map((e) => {
      const links = (e.links || []).filter((l) => grounded(l.url));
      return { ...e, links: links.length ? links : undefined, orgUrl: e.orgUrl && grounded(e.orgUrl) ? e.orgUrl : undefined };
    }),
  }));

  const basics = usedAI ? normalizeBasics(result?.data?.basics) : emptyBasics();
  basics.links = mergeHeaderLinks(basics.links.filter((l) => grounded(l.url)), rules.links);
  basics.name ||= career?.basics.name || source.text.split("\n").find((l) => l.trim() && !l.startsWith("HYPERLINKS") && !l.startsWith("- "))?.trim().slice(0, 80) || "";
  for (const key of ["headline", "email", "phone", "location"] as const) basics[key] ||= rules[key] || career?.basics[key] || "";

  if (career) {
    basics.photo = career.basics.photo;
    // Fill gaps with confirmed saved links; addresses in the uploaded file take priority.
    for (const saved of career.basics.links) {
      if (!saved.unverified && !basics.links.some((l) => l.kind === saved.kind || urlKey(l.url) === urlKey(saved.url))) {
        basics.links.push(saved);
      }
    }
    sections = attachSavedLinks(sections, careerAsHolder(career));
  }
  return { basics, sections, usedAI, model: result?.model };
}
