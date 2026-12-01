import { CareerProfile, CareerSource, ResumeLink } from "@/types/resume";
import { UserProfile } from "@/types/profile";
import { emptyCareer, normalizeCareer } from "@/lib/resume/assemble";
import { attachSavedLinks, careerAsHolder, urlKey } from "@/lib/resume/links";
import { keepProjectKinds } from "@/lib/resume/projects";
import { defaultLinkLabel, detectLinkKind, newId, normalizeUrl } from "@/lib/resume/text";
import { aiJson } from "./ai";

const CAREER_SCHEMA = `{
  "basics": { "name": "", "headline": "", "email": "", "phone": "", "location": "",
              "links": [{ "label": "LinkedIn", "url": "https://...", "kind": "linkedin|github|portfolio|website|scholar|other" }] },
  "summary": "3-4 sentence professional summary grounded in the facts",
  "experience": [{ "title": "Job title", "organization": "Company", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM or empty",
                   "current": false, "summary": "optional one line", "bullets": ["achievement-focused bullet", "..."], "tags": ["tools used"],
                   "orgUrl": "company website, only if given", "links": [{ "label": "Live preview", "url": "", "kind": "live|github|website|other" }] }],
  "workprojects": [{ "title": "Project built as part of a job", "organization": "that employer, written exactly as in experience", "startDate": "",
                     "endDate": "", "summary": "", "bullets": [""], "tags": ["tech"], "links": [{ "label": "Live preview", "url": "", "kind": "live|github|website|other" }] }],
  "projects": [{ "title": "Personal, university or open-source project", "organization": "context, e.g. Personal or the university", "startDate": "", "endDate": "",
                 "summary": "", "bullets": [""], "tags": ["tech"], "links": [{ "label": "Live preview", "url": "", "kind": "live|github|website|other" }] }],
  "education": [{ "title": "Degree and field", "organization": "Institution", "location": "", "startDate": "YYYY", "endDate": "YYYY",
                  "summary": "GPA / honours / thesis if given", "bullets": [] }],
  "skills": [{ "name": "Group name e.g. Languages, Frameworks, Tools, Testing, Soft skills", "skills": ["..."] }],
  "certifications": [{ "title": "", "organization": "issuer", "endDate": "YYYY-MM", "links": [{ "label": "Credential", "url": "" }], "bullets": [] }],
  "awards": [{ "title": "", "organization": "", "endDate": "", "summary": "", "bullets": [] }],
  "publications": [{ "title": "", "organization": "venue", "endDate": "", "links": [{ "label": "Paper", "url": "" }], "summary": "authors", "bullets": [] }],
  "training": [{ "title": "Course or training", "organization": "provider", "endDate": "", "bullets": [] }],
  "memberships": [{ "title": "Membership or role", "organization": "body", "bullets": [] }],
  "personalDetails": ["Label: value, only for details the candidate states, e.g. Date of Birth, Nationality, Father's Name"],
  "references": ["Name, title, organization, contact, one person per item"],
  "volunteer": [{ "title": "", "organization": "", "startDate": "", "endDate": "", "bullets": [] }],
  "languages": ["English (Fluent)"],
  "interests": []
}`;

function profileFacts(profile: UserProfile | null): string {
  if (!profile) return "";
  const lines = [
    `Name: ${profile.name}`,
    `Title: ${profile.title}`,
    `Email: ${profile.email}`,
    `Location: ${profile.currentLocation}`,
    profile.linkedinUrl && `LinkedIn: ${profile.linkedinUrl}`,
    profile.githubUrl && `GitHub: ${profile.githubUrl}`,
    profile.portfolioUrl && `Portfolio: ${profile.portfolioUrl}`,
    `Years of experience: ${profile.yearsOfExperience}`,
    profile.bio && `Bio: ${profile.bio}`,
    `Skills: ${profile.skills.map((s) => `${s.name} (${s.category || "Other"}, self-rated ${s.confidence}/10)`).join("; ")}`,
    (profile.education || []).length &&
      `Education: ${(profile.education || []).map((e) => `${e.degree}${e.fieldOfStudy ? ` in ${e.fieldOfStudy}` : ""}, ${e.institution} ${e.startYear || ""}-${e.endYear || ""} ${e.grade ? `GPA ${e.grade}` : ""}`).join("; ")}`,
    (profile.qualifications || []).length &&
      `Certifications: ${(profile.qualifications || []).map((q) => `${q.title} — ${q.issuer} ${q.issueYear || ""}`).join("; ")}`,
    (profile.languagesList || []).length && `Languages: ${(profile.languagesList || []).map((l) => `${l.language} (${l.proficiency})`).join(", ")}`,
  ];
  return lines.filter(Boolean).join("\n");
}

function linksFromText(text: string): ResumeLink[] {
  const urls = new Set<string>();
  // Profile addresses only: "github.com/user/repo" is a project link, not the profile.
  for (const m of text.matchAll(/\b(?:https?:\/\/)?(?:www\.)?(linkedin\.com\/in\/[\w%-]+|github\.com\/[\w-]+|gitlab\.com\/[\w-]+)(?![\w%-]|\/[\w-])/gi)) {
    urls.add(normalizeUrl(m[1]));
  }
  return [...urls].map((url) => {
    const kind = detectLinkKind(url);
    return { id: newId("lnk"), url, kind, label: defaultLinkLabel(kind) };
  });
}

/** Rule-based career profile from the JobRadar profile plus contact details found in uploaded text. */
export function careerFromRules(profile: UserProfile | null, sources: CareerSource[], aboutMe: string, previous?: CareerProfile | null): CareerProfile {
  const base = previous ? structuredClone(previous) : emptyCareer();
  const allText = sources.map((s) => s.text).join("\n");

  if (profile) {
    base.basics.name ||= profile.name;
    base.basics.headline ||= profile.title;
    base.basics.email ||= profile.email && !profile.email.includes("example.com") ? profile.email : "";
    base.basics.location ||= profile.currentLocation;
    const links: ResumeLink[] = [...base.basics.links];
    for (const [url, kind] of [
      [profile.linkedinUrl, "linkedin"],
      [profile.githubUrl, "github"],
      [profile.portfolioUrl, "portfolio"],
    ] as const) {
      if (url && !links.some((l) => l.url === normalizeUrl(url))) {
        links.push({ id: newId("lnk"), url: normalizeUrl(url), kind, label: defaultLinkLabel(kind) });
      }
    }
    base.basics.links = links;
    base.summary ||= profile.bio || "";
    if (base.education.length === 0) {
      base.education = (profile.education || []).map((e) => ({
        id: newId("ent"),
        title: [e.degree, e.fieldOfStudy].filter(Boolean).join(" in "),
        organization: e.institution,
        startDate: e.startYear,
        endDate: e.endYear,
        summary: e.grade ? `GPA: ${e.grade}` : undefined,
        bullets: [],
      }));
    }
    if (base.certifications.length === 0) {
      base.certifications = (profile.qualifications || []).map((q) => ({
        id: newId("ent"),
        title: q.title,
        organization: q.issuer,
        endDate: q.issueYear,
        url: q.credentialUrl,
        bullets: [],
      }));
    }
    if (base.skills.length === 0) {
      const groups = new Map<string, string[]>();
      for (const s of [...profile.skills].sort((a, b) => b.confidence - a.confidence)) {
        const g = s.category || "Other";
        groups.set(g, [...(groups.get(g) || []), s.name]);
      }
      base.skills = [...groups.entries()].map(([name, skills]) => ({ id: newId("skg"), name, skills }));
    }
    if (base.languages.length === 0) {
      base.languages = (profile.languagesList || []).map((l) => `${l.language} (${l.proficiency.split(" /")[0]})`);
    }
  }

  if (!base.basics.email) base.basics.email = allText.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] || "";
  if (!base.basics.phone) base.basics.phone = allText.match(/(?:\+?88)?0?1[3-9]\d{2}[-\s]?\d{6}|\+?\d[\d\s-]{8,14}\d/)?.[0]?.trim() || "";
  base.basics.links = mergeHeaderLinks(base.basics.links, linksFromText(`${allText}\n${aboutMe}`));

  base.aboutMe = aboutMe || base.aboutMe;
  base.sources = mergeSources(base.sources, sources);
  base.builtWith = previous?.builtWith === "ai" ? "ai" : "rules";
  base.updatedAt = new Date().toISOString();
  return base;
}

/** Adds links found in documents. A real address replaces an unconfirmed guess of the same kind. */
export function mergeHeaderLinks(current: ResumeLink[], found: ResumeLink[]): ResumeLink[] {
  const out = [...current];
  for (const link of found) {
    if (out.some((l) => urlKey(l.url) === urlKey(link.url))) {
      const i = out.findIndex((l) => urlKey(l.url) === urlKey(link.url));
      out[i] = { ...out[i], unverified: undefined };
      continue;
    }
    const guess = out.findIndex((l) => l.unverified && l.kind === link.kind);
    if (guess >= 0) out[guess] = { ...link, id: out[guess].id, label: out[guess].label };
    else out.push(link);
  }
  return out;
}

/** Drops addresses that do not literally appear in the candidate's material (AI inventions). */
function groundLinks(career: CareerProfile, evidence: string, previous: CareerProfile | null) {
  const haystack = evidence.toLowerCase();
  const known = new Map<string, ResumeLink>();
  if (previous) {
    const holder = careerAsHolder(previous);
    for (const l of [...holder.basics.links, ...holder.sections.flatMap((s) => (s.entries || []).flatMap((e) => e.links || []))]) {
      known.set(urlKey(l.url), l);
    }
  }
  const keep = (links: ResumeLink[]) =>
    links.flatMap((l) => {
      const saved = known.get(urlKey(l.url));
      if (saved) return [saved];
      return haystack.includes(urlKey(l.url)) ? [l] : [];
    });
  career.basics.links = keep(career.basics.links);
  for (const section of careerAsHolder(career).sections) {
    for (const e of section.entries || []) {
      const links = keep(e.links || []);
      e.links = links.length ? links : undefined;
      if (e.orgUrl && !haystack.includes(urlKey(e.orgUrl))) e.orgUrl = undefined;
    }
  }
}

export function mergeSources(existing: CareerSource[], incoming: CareerSource[]): CareerSource[] {
  const out = [...existing];
  for (const s of incoming) {
    const dup = out.findIndex((o) => (o.fileName && o.fileName === s.fileName) || o.text === s.text);
    // A freshly uploaded file keeps its embedded links; the older Profile-page copy does not.
    if (dup >= 0 && out[dup].kind === "upload" && s.kind === "profile-resume") continue;
    if (dup >= 0) out[dup] = s;
    else out.push(s);
  }
  return out.slice(-12);
}

/**
 * Builds or updates the career profile with AI, merging every source. Falls back to the
 * rule-based builder when Gemini is not configured or fails.
 */
export async function buildCareerProfile(input: {
  sources: CareerSource[];
  aboutMe: string;
  previous: CareerProfile | null;
  profile: UserProfile | null;
  memories: string;
}): Promise<{ career: CareerProfile; usedAI: boolean; model?: string }> {
  const sources = mergeSources(input.previous?.sources || [], input.sources);
  const sourceText = sources
    .map((s) => `=== ${s.label}${s.fileName ? ` (${s.fileName})` : ""} ===\n${s.text.slice(0, 14000)}`)
    .join("\n\n")
    .slice(0, 45000);

  const previousJson = input.previous
    ? JSON.stringify({
        ...input.previous,
        basics: { ...input.previous.basics, photo: undefined },
        sources: undefined,
        facts: undefined,
        aboutMe: undefined,
      })
    : "none";
  const facts = (input.previous?.facts || []).map((f) => `- ${f.question ? `${f.question} → ` : ""}${f.answer}`).join("\n");

  const prompt = `You are an expert resume writer and career coach. Build ONE complete, de-duplicated master career profile
for this candidate by merging every source below. It will be the single source of truth for generating tailored resumes later,
so keep ALL roles, projects, education, certifications and achievements you find (do not drop older items), and keep bullets
specific and achievement-focused.

${"Use only facts from the sources. Never invent employers, dates, degrees, metrics or tools. Keep the candidate's own numbers exactly."}

UPLOADED RESUMES AND DOCUMENTS:
${sourceText || "(none)"}

JOBRADAR PROFILE DATA:
${profileFacts(input.profile) || "(none)"}

ABOUT ME (written by the candidate):
${input.aboutMe || input.previous?.aboutMe || "(none)"}

FACTS FROM EARLIER Q&A:
${facts || "(none)"}

${input.memories ? `AI MEMORY ABOUT THE CANDIDATE:\n${input.memories.slice(0, 4000)}` : ""}

EXISTING CAREER PROFILE TO MERGE INTO (may be "none"):
${previousJson.slice(0, 20000)}

Rules:
- Merge duplicates (same role/company or same degree) into one entry, combining their best bullets.
- Dates as "YYYY-MM" or "YYYY"; leave endDate empty and set current=true for ongoing roles.
- 3-7 bullets per role, each starting with a strong past-tense verb (present tense for current roles).
- Group skills into 3-7 meaningful groups.
- "workprojects" are only projects the sources show were built for an employer; everything else goes in "projects". Keep every
  project of the existing profile in the list it is already in: the candidate sorted them.
- basics.links holds ONLY the candidate's own profile pages (LinkedIn, GitHub, portfolio, scholar, personal website). Project,
  product, demo and company addresses go on their entry, never in basics.links.
- Links must be full URLs that literally appear in the sources (see any "HYPERLINKS EMBEDDED IN THIS DOCUMENT" list; use the line
  text there to attach each project or company link to the right entry). NEVER guess or construct a URL from a name or an email
  address. If you only see the word "LinkedIn" or "GitHub" without an address, leave that link out.

Return ONLY JSON matching this schema:
${CAREER_SCHEMA}`;

  const result = await aiJson<Record<string, unknown>>(prompt, { maxTokens: 12000, temperature: 0.2, timeoutMs: 90_000 });
  if (!result) {
    return { career: careerFromRules(input.profile, input.sources, input.aboutMe, input.previous), usedAI: false };
  }

  const career = normalizeCareer(result.data, input.previous || emptyCareer());
  career.aboutMe = input.aboutMe || input.previous?.aboutMe || "";
  career.sources = sources;
  career.facts = input.previous?.facts || [];
  career.builtWith = "ai";
  // Keep contact details the AI may have dropped.
  const fallback = careerFromRules(input.profile, sources, input.aboutMe, null).basics;
  for (const key of ["name", "headline", "email", "phone", "location"] as const) {
    career.basics[key] ||= fallback[key];
  }

  const previous = input.previous;
  const evidence = [sourceText, ...sources.map((s) => s.text), profileFacts(input.profile), career.aboutMe, facts, input.memories].join("\n");
  groundLinks(career, evidence, previous);
  // Demo and certificate addresses never belong in the header.
  career.basics.links = career.basics.links.filter((l) => l.kind !== "live" && l.kind !== "other");
  career.basics.links = mergeHeaderLinks(
    previous?.basics.links.length ? mergeHeaderLinks(previous.basics.links, career.basics.links) : career.basics.links,
    fallback.links
  );
  if (previous) {
    // Things the AI must never lose: the photo, saved links and personal details.
    career.basics.photo = previous.basics.photo;
    keepProjectKinds(career, previous);
    if (!career.workprojects.length) career.workprojects = previous.workprojects;
    const saved = careerAsHolder(previous);
    for (const section of careerAsHolder(career).sections) {
      const [merged] = attachSavedLinks([section], saved);
      merged.entries?.forEach((e, i) => Object.assign(section.entries![i], e));
    }
    if (!career.personalDetails.length) career.personalDetails = previous.personalDetails;
    if (!career.references.length) career.references = previous.references;
    if (!career.training.length) career.training = previous.training;
    if (!career.memberships.length) career.memberships = previous.memberships;
  }
  return { career, usedAI: true, model: result.model };
}
