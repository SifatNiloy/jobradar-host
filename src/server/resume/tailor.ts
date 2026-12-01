import {
  CareerProfile,
  ClarifyingQuestion,
  QuestionAnswer,
  ResumeBasics,
  ResumeFormat,
  ResumeSection,
  ResumeTarget,
  SectionKind,
  TargetAnalysis,
} from "@/types/resume";
import { assembleSections, normalizeSection, plainProjectsTitle, withCvDetails } from "@/lib/resume/assemble";
import { sortProjects, withProjectKinds } from "@/lib/resume/projects";
import { containsKeyword, extractKeywords, normalizeKeyword } from "@/lib/resume/keywords";
import { LinkHolder, attachSavedLinks, careerAsHolder } from "@/lib/resume/links";
import { DEFAULT_ORDER, SECTION_KINDS, getTemplate } from "@/lib/resume/templates";
import { newId, resumeToPlainText } from "@/lib/resume/text";
import { cleanFit, cleanRequirements, fallbackFit } from "@/lib/resume/fit";
import { ResumeDocument } from "@/types/resume";
import { aiJson, TRUTHFULNESS_RULES } from "./ai";

/** Everything the career profile says, as plain text, for keyword and skill checks. */
export function careerText(c: CareerProfile): string {
  return [
    c.basics.headline,
    c.summary,
    c.aboutMe,
    ...c.experience.flatMap((e) => [e.title, e.organization, e.summary, ...e.bullets, ...(e.tags || [])]),
    ...[...c.workprojects, ...c.projects].flatMap((e) => [e.title, e.summary, ...e.bullets, ...(e.tags || [])]),
    ...c.education.map((e) => `${e.title} ${e.organization} ${e.summary || ""}`),
    ...c.skills.flatMap((g) => g.skills),
    ...c.certifications.map((e) => e.title),
    ...(c.training || []).map((e) => e.title),
    ...c.facts.map((f) => f.answer),
    // Languages count too; Bangla and Bengali are the same language.
    ...c.languages.map((l) => (/bengali|bangla/i.test(l) ? `${l} Bangla Bengali` : l)),
  ]
    .filter(Boolean)
    .join("\n");
}

/** Compact JSON of the career profile for prompts. Leaves out source text, the photo, personal details and references. */
function careerForPrompt(c: CareerProfile): string {
  return JSON.stringify({
    basics: { ...c.basics, photo: undefined },
    summary: c.summary,
    aboutMe: c.aboutMe,
    experience: c.experience,
    workprojects: c.workprojects,
    projects: c.projects,
    education: c.education,
    skills: c.skills,
    certifications: c.certifications,
    awards: c.awards,
    publications: c.publications,
    volunteer: c.volunteer,
    training: c.training,
    memberships: c.memberships,
    languages: c.languages,
    interests: c.interests,
    factsFromQA: c.facts.map((f) => (f.question ? `${f.question} → ${f.answer}` : f.answer)),
  }).slice(0, 40000);
}

function targetForPrompt(t: ResumeTarget): string {
  return [
    `Target role: ${t.jobTitle}`,
    t.company && `Company: ${t.company}`,
    t.seniority && `Seniority: ${t.seniority}`,
    t.industry && `Industry: ${t.industry}`,
    t.notes && `Candidate's instructions: ${t.notes}`,
    t.jobDescription ? `Job description:\n${t.jobDescription.slice(0, 12000)}` : "No job description provided; tailor to the role in general.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Sections copied from the career profile word for word; the AI never writes them. */
const VERBATIM = new Set<SectionKind>(["personal", "references", "declaration"]);

function cleanQuestions(raw: unknown): ClarifyingQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((q): ClarifyingQuestion | null => {
      const r = (q || {}) as Record<string, unknown>;
      const question = typeof r.question === "string" ? r.question.trim() : "";
      if (!question) return null;
      const options = Array.isArray(r.options) ? r.options.filter((o): o is string => typeof o === "string" && o.trim() !== "").map((o) => o.trim()).slice(0, 8) : [];
      return {
        id: newId("q"),
        question: question.slice(0, 300),
        why: typeof r.why === "string" ? r.why.slice(0, 300) : "",
        multi: Boolean(r.multi),
        options,
        allowText: r.allowText !== false,
        placeholder: typeof r.placeholder === "string" ? r.placeholder.slice(0, 200) : undefined,
      };
    })
    .filter((q): q is ClarifyingQuestion => q !== null)
    .slice(0, 7);
}

function keywordQuestion(keywords: string[], career: CareerProfile): ClarifyingQuestion | null {
  const text = normalizeKeyword(careerText(career));
  const missing = keywords.filter((k) => !containsKeyword(text, k)).slice(0, 10);
  if (missing.length === 0) return null;
  return {
    id: "kw-confirm",
    question: "The job asks for these skills, but they are not in your profile yet. Which have you genuinely used?",
    why: "Only skills you confirm are added, so your keyword match improves without exaggerating.",
    multi: true,
    options: missing,
    allowText: true,
    placeholder: "Optional: where you used them, e.g. “Jira daily at Company X for sprint tracking”",
  };
}

function fallbackAnalysis(career: CareerProfile, target: ResumeTarget, format: ResumeFormat): TargetAnalysis {
  const keywords = extractKeywords(`${target.jobTitle}\n${target.jobDescription || ""}`);
  const text = normalizeKeyword(careerText(career));
  const { fit, requirements } = fallbackFit(keywords, careerText(career));
  return {
    fit,
    requirements,
    roleFamily: target.jobTitle,
    summary: target.jobDescription
      ? `Keywords were extracted from the job description without AI. Configure a Gemini key for a deeper analysis.`
      : `Tailoring for ${target.jobTitle}. Paste a job description for keyword matching.`,
    keywords,
    mustHaves: [],
    strengths: keywords.filter((k) => containsKeyword(text, k)).slice(0, 8),
    gaps: keywords.filter((k) => !containsKeyword(text, k)).slice(0, 8),
    recommendedFormat: format,
    sectionOrder: DEFAULT_ORDER[format],
  };
}

function fallbackQuestions(career: CareerProfile, target: ResumeTarget): ClarifyingQuestion[] {
  const experiences = [...career.experience, ...career.workprojects, ...career.projects]
    .map((e) => [e.title, e.organization].filter(Boolean).join(" — "))
    .slice(0, 8);
  const questions: ClarifyingQuestion[] = [];
  if (experiences.length > 1) {
    questions.push({
      id: newId("q"),
      question: `Which of your experiences are most relevant to ${target.jobTitle}?`,
      why: "The most relevant work goes first and gets the most bullet points.",
      multi: true,
      options: experiences,
      allowText: true,
    });
  }
  questions.push({
    id: newId("q"),
    question: "What measurable results can you share? (users served, % improvement, time or money saved, team size)",
    why: "Numbers make bullets far more convincing to recruiters.",
    multi: false,
    options: [],
    allowText: true,
    placeholder: "e.g. Cut API response time by 40%; served 20k monthly users; led a team of 4",
  });
  questions.push({
    id: newId("q"),
    question: "What should this resume emphasize?",
    why: "Sets the tone of the summary and which bullets are kept.",
    multi: true,
    options: ["Technical depth", "Leadership & ownership", "Business impact", "Customer / stakeholder communication", "Fast learning & adaptability"],
    allowText: true,
  });
  return questions;
}

/** Understand the target and decide what to ask the candidate before writing. */
export async function analyzeTarget(
  career: CareerProfile,
  target: ResumeTarget,
  format: ResumeFormat
): Promise<{ analysis: TargetAnalysis; questions: ClarifyingQuestion[]; usedAI: boolean }> {
  const prompt = `You are a senior recruiter and resume strategist. A candidate wants a ${format === "cv" ? "multi-page CV" : "one-page resume"}
tailored to the target below. Compare the target with the candidate's career profile.

${targetForPrompt(target)}

CANDIDATE CAREER PROFILE (JSON):
${careerForPrompt(career)}

Tasks:
1. Identify the role family and what this employer really screens for.
2. List 15-30 ATS keywords exactly as recruiters/ATS would search them (skills, tools, methods, domain terms, soft skills).
3. List the must-have requirements, the candidate's strongest matching evidence, and the gaps.
4. Recommend the best section order for this target (use only: summary, experience, workprojects (company projects), projects (personal projects), education, skills, competencies,
   training, certifications, conferences, awards, publications, research, teaching, memberships, volunteer, leadership,
   languages, interests, personal, references, declaration).
5. Write 3-6 clarifying questions whose answers would materially improve THIS resume. Ask only about things that are missing
   or ambiguous in the profile (metrics/outcomes, relevant experience not yet described, which projects to feature, leadership or
   domain exposure, transferable experience for a career switch, preferences such as tone). Each question must offer 2-6 concrete
   multiple-choice options built from the candidate's real background, plus allow a written answer.
   Do NOT ask for information already in the profile. Do NOT ask about salary, age, religion, marital status or other personal data.
   Each option must be ONE unambiguous claim: never combine alternatives with "or" (write "Playwright" and "Selenium" as separate options
   in a multi-select question instead of "Playwright or Selenium").
6. FIT CHECK. Before any resume is written, judge honestly, like a recruiter screening applications, whether this candidate is a
   realistic match. Weigh the field and level of education the job requires, the type and years of experience, the domain,
   licences or certifications, must-have hard skills and language. Do not be encouraging for its own sake.
   - level: "strong" (meets nearly all must-haves), "good" (meets the core with a few gaps), "partial" (relevant background but
     missing important must-haves), "weak" (the core background, meaning field of study or main experience, does not fit; for
     example a software engineer applying for a school teaching post that requires a B.Ed or classroom experience).
   - score: 0-100, the chance of passing the first screening.
   - verdict: 1-2 direct sentences to the candidate ("You ...").
   - reasons: 2-5 short points covering what matches and what does not.
   - blockers: requirements the profile clearly does not meet (degree subject, years, licence, domain), each named as the
     requirement itself, e.g. "B.Ed degree (mandatory)" or "3+ years of classroom teaching", not "Lack of ...". Empty if none.
   - suggestion: background the candidate might have but has not listed that would improve the match (e.g. "tutoring or
     teaching experience; your Chemistry degree"). Empty if nothing would.
7. REQUIREMENTS. List 8-25 things the posting asks for, each with a short canonical name of 1-4 words, so the same skill gets
   the same name in every job: "Python", "Selenium", "REST APIs", "Classroom Management", "Communication", "Leadership",
   "B.Ed", "IELTS". Split combined items ("Python/Django" becomes two). Leave out years of experience and salary.
   - type: "hard" (tools, technical or domain skills), "soft" (interpersonal skills and work habits), "qualification"
     (degree, certification, licence).
   - importance: "must" if required, "nice" if preferred or a plus.
   - met: true only when the profile clearly shows it (clear synonyms count).

Return ONLY JSON:
{
  "analysis": {
    "roleFamily": "", "summary": "1-2 sentences", "keywords": [""], "mustHaves": [""], "strengths": [""], "gaps": [""],
    "recommendedFormat": "resume|cv", "sectionOrder": ["summary", "experience"],
    "fit": { "level": "strong|good|partial|weak", "score": 0, "verdict": "", "reasons": [""], "blockers": [""], "suggestion": "" },
    "requirements": [{ "skill": "", "type": "hard|soft|qualification", "importance": "must|nice", "met": false }]
  },
  "questions": [{ "question": "", "why": "", "multi": true, "options": [""], "allowText": true, "placeholder": "" }]
}`;

  const result = await aiJson<{ analysis?: Record<string, unknown>; questions?: unknown }>(prompt, {
    maxTokens: 8000,
    temperature: 0.3,
  });

  if (!result?.data?.analysis) {
    const analysis = fallbackAnalysis(career, target, format);
    const kwQ = keywordQuestion(analysis.keywords, career);
    return { analysis, questions: [...fallbackQuestions(career, target), ...(kwQ ? [kwQ] : [])], usedAI: false };
  }

  const a = result.data.analysis;
  const list = (v: unknown, max = 30) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()).slice(0, max) : []);
  const order = list(a.sectionOrder, 24).filter((k): k is SectionKind => SECTION_KINDS.includes(k as SectionKind));
  const analysis: TargetAnalysis = {
    roleFamily: typeof a.roleFamily === "string" ? a.roleFamily : target.jobTitle,
    summary: typeof a.summary === "string" ? a.summary : "",
    keywords: list(a.keywords, 30),
    mustHaves: list(a.mustHaves, 12),
    strengths: list(a.strengths, 10),
    gaps: list(a.gaps, 10),
    recommendedFormat: a.recommendedFormat === "cv" ? "cv" : "resume",
    sectionOrder: order.length ? order : DEFAULT_ORDER[format],
  };
  const requirements = cleanRequirements(a.requirements);
  const fit = cleanFit(a.fit);
  const fallback = fallbackFit(analysis.keywords, careerText(career));
  analysis.requirements = requirements.length ? requirements : fallback.requirements;
  analysis.fit = fit || fallback.fit;

  const questions = cleanQuestions(result.data.questions);
  // Ask about missing hard skills the posting needs, plus any ATS keywords the profile lacks.
  const unmet = analysis.requirements.filter((r) => !r.met && r.type === "hard").map((r) => r.skill);
  const kwQ = keywordQuestion([...unmet, ...analysis.keywords.filter((k) => !unmet.includes(k))], career);
  return { analysis, questions: kwQ ? [...questions, kwQ] : questions, usedAI: true };
}

function answersForPrompt(answers: QuestionAnswer[]): string {
  return answers
    .filter((a) => a.selected.length || a.text.trim())
    .map((a) => `Q: ${a.question}\nA: ${[a.selected.join("; "), a.text.trim()].filter(Boolean).join(" — ")}`)
    .join("\n\n");
}

/** Skills the candidate confirmed in the keyword question, merged into the career profile copy used for generation. */
function withConfirmedSkills(career: CareerProfile, answers: QuestionAnswer[]): CareerProfile {
  const confirmed = answers.find((a) => a.questionId === "kw-confirm")?.selected || [];
  if (confirmed.length === 0) return career;
  const copy = structuredClone(career);
  const group = copy.skills.find((g) => /additional|other|tools/i.test(g.name)) || copy.skills[copy.skills.length - 1];
  if (group) group.skills.push(...confirmed.filter((s) => !group.skills.includes(s)));
  else copy.skills.push({ id: newId("skg"), name: "Additional skills", skills: confirmed });
  return copy;
}

export interface GeneratedContent {
  basics: ResumeBasics;
  sections: ResumeSection[];
  usedAI: boolean;
  model?: string;
  /** Skills/tools in the output that do not appear in the career profile or the answers. */
  unverified: string[];
}

/** Skills and tech tags the writer used that the candidate never mentioned, for the user to double-check. */
export function findUnverifiedSkills(sections: ResumeSection[], career: CareerProfile, answers: QuestionAnswer[]): string[] {
  const answerText = answers.map((a) => `${a.selected.join(" ")} ${a.text}`).join(" ");
  const known = normalizeKeyword(`${careerText(career)} ${answerText}`);
  const used = sections.flatMap((s) => [
    ...(s.skillGroups || []).flatMap((g) => g.skills),
    ...(s.entries || []).flatMap((e) => e.tags || []),
  ]);
  const out: string[] = [];
  for (const skill of used) {
    if (!containsKeyword(known, skill) && !out.some((o) => normalizeKeyword(o) === normalizeKeyword(skill))) out.push(skill);
  }
  return out.slice(0, 20);
}

/** Write the tailored resume content. */
export async function generateTailored(input: {
  career: CareerProfile;
  target: ResumeTarget;
  analysis: TargetAnalysis | null;
  answers: QuestionAnswer[];
  format: ResumeFormat;
  templateId: string;
  /** An existing resume the new one should be built on. */
  base?: ResumeDocument | null;
}): Promise<GeneratedContent> {
  const career = withConfirmedSkills(input.career, input.answers);
  const template = getTemplate(input.templateId);
  const wanted = (input.analysis?.sectionOrder?.length ? input.analysis.sectionOrder : template.preferredOrder) || DEFAULT_ORDER[input.format];
  const order = withProjectKinds(input.format === "cv" ? [...wanted, ...DEFAULT_ORDER.cv.filter((k) => !wanted.includes(k))] : wanted);
  // Links come from saved data only, never from the AI.
  const linkSources: LinkHolder[] = [careerAsHolder(career), ...(input.base ? [input.base] : [])];
  const withLinks = (sections: ResumeSection[]) => linkSources.reduce((acc, source) => attachSavedLinks(acc, source), sections);
  const keywords = input.analysis?.keywords || extractKeywords(`${input.target.jobTitle} ${input.target.jobDescription || ""}`);
  const basics = structuredClone(career.basics);

  const lengthRules =
    input.format === "resume"
      ? `FORMAT: ONE-PAGE RESUME (about 450-650 words in total).
- Summary: 2-3 sentences aimed at the target.
- Experience: the 2-4 most relevant roles. Most relevant/recent role 3-5 bullets, older roles 2-3 bullets. Each bullet under 28 words.
- Projects: 1-4 most relevant across company and personal projects (fewer when experience is strong), 1-2 bullets each.
- Skills: 3-5 groups, most relevant skills first. Include confirmed skills only.
- Education: degrees only, no coursework unless the candidate is a fresh graduate.
- Omit sections that do not help this target.`
      : `FORMAT: MULTI-PAGE CV (comprehensive).
- Summary: 3-4 sentences.
- Include ALL roles, projects, education, research, publications, teaching, certifications, awards and volunteering that exist.
- 3-6 bullets per role. Keep every fact; order by relevance within each section.`;

  const prompt = `You are an expert resume writer. Write a tailored ${input.format === "cv" ? "CV" : "resume"} for the target below.

${TRUTHFULNESS_RULES}

${targetForPrompt(input.target)}

TARGET ANALYSIS:
${input.analysis ? JSON.stringify({ ...input.analysis, sectionOrder: undefined }) : "(none)"}

ATS KEYWORDS TO COVER (only where the candidate's facts support them): ${keywords.join(", ")}

CANDIDATE ANSWERS TO CLARIFYING QUESTIONS (treat as true facts):
${answersForPrompt(input.answers) || "(none)"}

CANDIDATE CAREER PROFILE (JSON):
${careerForPrompt(career)}
${
  input.base
    ? `
CURRENT RESUME the candidate wants to build on. Its facts are true. Keep its structure and strong wording where they suit the
target, and change what the target calls for:
${resumeToPlainText(input.base).slice(0, 9000)}
`
    : ""
}
${lengthRules}

Writing rules:
- Lead each bullet with a strong action verb, then what you did, how, and the result. Use the job's terminology where truthful.
- For a career switch (e.g. engineer → QA or executive roles), frame real experience in terms of the target's needs (transferable skills).
- Headline: a short professional title line suited to the target and true to the candidate's background (e.g. "Software Engineer | Test Automation & Quality").
- Do not output any URLs; links are added afterwards from the candidate's saved data. Keep organization and project names exactly
  as written in the profile so they can be matched.
- Company projects (profile "workprojects") go in a section of kind "workprojects" titled "Professional Projects", with
  organization set to the company. Personal projects (profile "projects") go in kind "projects" titled "Personal Projects".
  Never move a project from one kind to the other.
- Section order: ${order.join(", ")}.
- Section titles must be standard (Summary, Experience, Professional Projects, Personal Projects, Skills, Education, Certifications, Awards & Achievements, Publications, Languages...).

Return ONLY JSON:
{
  "headline": "",
  "sections": [
    { "kind": "summary", "title": "Summary", "text": "" },
    { "kind": "experience", "title": "Experience", "entries": [{ "title": "", "organization": "", "location": "", "startDate": "YYYY-MM", "endDate": "", "current": false, "bullets": [""], "tags": [""] }] },
    { "kind": "skills", "title": "Skills", "skillGroups": [{ "name": "", "skills": [""] }] },
    { "kind": "languages", "title": "Languages", "items": [""] }
  ]
}`;

  const result = await aiJson<{ headline?: string; sections?: unknown[] }>(prompt, {
    maxTokens: input.format === "cv" ? 14000 : 8000,
    temperature: 0.35,
    timeoutMs: 120_000,
  });

  const written = (result?.data?.sections || [])
    .map(normalizeSection)
    .filter((s): s is ResumeSection => s !== null && Boolean(s.text || s.entries?.length || s.skillGroups?.length || s.items?.length))
    .filter((s) => !VERBATIM.has(s.kind))
    .map((s) => ({ ...s, entries: s.entries?.map((e) => ({ ...e, links: undefined, orgUrl: undefined })) }));

  const assembled = assembleSections(career, { format: input.format, keywords, order, templateId: input.templateId });
  const finish = (sections: ResumeSection[]) => withLinks(input.format === "cv" ? withCvDetails(sections) : sections);
  if (!result || written.length < 2) {
    return { basics, sections: finish(assembled), usedAI: false, unverified: [] };
  }
  const sections = finish(plainProjectsTitle(sortProjects([...written, ...assembled.filter((s) => VERBATIM.has(s.kind))], career)));

  if (typeof result.data.headline === "string" && result.data.headline.trim()) {
    basics.headline = result.data.headline.trim().slice(0, 160);
  }
  return { basics, sections, usedAI: true, model: result.model, unverified: findUnverifiedSkills(sections, career, input.answers) };
}
