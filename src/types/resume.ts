/**
 * Resume / CV builder data model.
 *
 * CareerProfile  – the master knowledge base about the candidate, built once from uploaded
 *                  resumes, profile data, "about me" notes and answers to AI questions.
 * ResumeDocument – one tailored resume or CV for a specific target role or job. Generated from
 *                  the career profile, then freely edited.
 */

export type ResumeFormat = "resume" | "cv";

export type LinkKind = "linkedin" | "github" | "portfolio" | "website" | "scholar" | "other";

export interface ResumeLink {
  id: string;
  /** Visible text, e.g. "LinkedIn" or "Portfolio". */
  label: string;
  url: string;
  kind: LinkKind;
}

export interface ResumeBasics {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ResumeLink[];
}

export type SectionKind =
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "certifications"
  | "awards"
  | "publications"
  | "research"
  | "teaching"
  | "volunteer"
  | "leadership"
  | "languages"
  | "interests"
  | "references"
  | "custom";

export interface ResumeEntry {
  id: string;
  /** Role, degree, project name, certificate or award name. */
  title: string;
  /** Company, institution, issuer or publisher. */
  organization?: string;
  location?: string;
  /** "YYYY-MM", "YYYY" or free text. */
  startDate?: string;
  endDate?: string;
  current?: boolean;
  /** Link shown on the entry (project demo, repo, certificate, paper). */
  url?: string;
  urlLabel?: string;
  /** One-line description shown under the title. */
  summary?: string;
  bullets: string[];
  /** Technologies or keywords, shown as "Tech: a, b, c". */
  tags?: string[];
}

export interface SkillGroup {
  id: string;
  name: string;
  skills: string[];
}

export interface ResumeSection {
  id: string;
  kind: SectionKind;
  title: string;
  visible: boolean;
  /** Paragraph content (summary, custom text). Supports [label](url) links and **bold**. */
  text?: string;
  entries?: ResumeEntry[];
  skillGroups?: SkillGroup[];
  /** Simple list (languages, interests, references). */
  items?: string[];
}

export type TemplateId = "classic" | "modern" | "compact" | "executive" | "technical" | "academic";
export type FontId = "calibri" | "arial" | "helvetica" | "georgia" | "garamond" | "times" | "cambria";

export interface ResumeDesign {
  template: TemplateId;
  fontFamily: FontId;
  /** Base font size in points. */
  fontSize: number;
  lineHeight: number;
  /** Page margin in millimetres. */
  margin: number;
  /** Space between sections, in points. */
  sectionSpacing: number;
  accentColor: string;
  paper: "a4" | "letter";
  /** "label" shows "LinkedIn" as a clickable word; "url" shows "linkedin.com/in/you". */
  linkStyle: "label" | "url";
  dateFormat: "MMM YYYY" | "MM/YYYY" | "YYYY";
  headerAlign: "left" | "center";
}

export interface ResumeTarget {
  /** Role title the resume is aimed at, e.g. "QA Engineer" or "Operations Executive". */
  jobTitle: string;
  company?: string;
  jobDescription?: string;
  jobUrl?: string;
  /** Id of a job in the JobRadar database, when started from a listing. */
  jobId?: string;
  industry?: string;
  seniority?: string;
  /** Free-form instructions, e.g. "emphasize leadership, keep it to one page". */
  notes?: string;
}

export interface TargetAnalysis {
  roleFamily: string;
  /** One or two sentences: what this employer is really looking for. */
  summary: string;
  keywords: string[];
  mustHaves: string[];
  strengths: string[];
  gaps: string[];
  recommendedFormat: ResumeFormat;
  sectionOrder: SectionKind[];
}

export interface ClarifyingQuestion {
  id: string;
  question: string;
  /** Why the answer improves the resume. */
  why: string;
  multi: boolean;
  options: string[];
  allowText: boolean;
  placeholder?: string;
}

export interface QuestionAnswer {
  questionId: string;
  question: string;
  selected: string[];
  text: string;
}

export interface ResumeDocument {
  id: string;
  name: string;
  format: ResumeFormat;
  target: ResumeTarget;
  analysis?: TargetAnalysis | null;
  answers?: QuestionAnswer[];
  basics: ResumeBasics;
  sections: ResumeSection[];
  design: ResumeDesign;
  generatedBy: "ai" | "rules" | "blank";
  aiModel?: string | null;
  /** Skills the AI used that were not found in the career profile or answers. Shown for review. */
  unverifiedSkills?: string[];
  createdAt: string;
  updatedAt: string;
}

export type ResumeDocumentSummary = Pick<
  ResumeDocument,
  "id" | "name" | "format" | "generatedBy" | "createdAt" | "updatedAt"
> & { targetTitle: string; company?: string; template: TemplateId; atsScore?: number };

export interface CareerSource {
  id: string;
  kind: "upload" | "profile-resume" | "profile";
  label: string;
  fileName?: string;
  chars: number;
  addedAt: string;
  /** Extracted text, kept so the profile can be rebuilt later. */
  text: string;
}

export interface CareerFact {
  id: string;
  question?: string;
  answer: string;
  addedAt: string;
}

export interface CareerProfile {
  basics: ResumeBasics;
  summary: string;
  /** What the candidate wrote about themselves. */
  aboutMe: string;
  experience: ResumeEntry[];
  projects: ResumeEntry[];
  education: ResumeEntry[];
  skills: SkillGroup[];
  certifications: ResumeEntry[];
  awards: ResumeEntry[];
  publications: ResumeEntry[];
  volunteer: ResumeEntry[];
  languages: string[];
  interests: string[];
  /** Facts learned from answers to the AI's questions. Reused for every future resume. */
  facts: CareerFact[];
  sources: CareerSource[];
  builtWith: "ai" | "rules" | "manual" | null;
  updatedAt: string;
}

export type AssistAction =
  | "improve"
  | "quantify"
  | "shorten"
  | "expand"
  | "keywords"
  | "summary"
  | "bullets"
  | "cover_letter";

export interface AtsCheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface AtsReport {
  score: number;
  keywordScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  checks: AtsCheck[];
  wordCount: number;
}
