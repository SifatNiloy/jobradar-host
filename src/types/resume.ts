/**
 * Resume / CV builder data model.
 *
 * CareerProfile  – the master knowledge base about the candidate, built once from uploaded
 *                  resumes, profile data, "about me" notes and answers to AI questions.
 * ResumeDocument – one tailored resume or CV for a specific target role or job. Generated from
 *                  the career profile, then freely edited.
 */

export type ResumeFormat = "resume" | "cv";

export type LinkKind = "linkedin" | "github" | "portfolio" | "website" | "scholar" | "live" | "other";

export interface ResumeLink {
  id: string;
  /** Visible text, e.g. "LinkedIn" or "Portfolio". */
  label: string;
  url: string;
  kind: LinkKind;
  /** The address was not found in your documents (an AI guess): check it. Cleared when you edit or confirm it. */
  unverified?: boolean;
  /** Header link kept but left off this resume. */
  hidden?: boolean;
}

export interface ResumeBasics {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: ResumeLink[];
  /** Portrait photo as a data URL (4:5 JPEG), mainly for CVs. */
  photo?: string;
}

export type SectionKind =
  | "summary"
  | "experience"
  /** Projects built as part of a job. */
  | "workprojects"
  /** Personal, university and open-source projects. */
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
  | "training"
  | "conferences"
  | "memberships"
  | "competencies"
  | "personal"
  | "declaration"
  | "custom";

export type OrgPlacement = "same-line" | "next-line";
export type DatePlacement = "right" | "inline" | "below" | "left";
export type HeadingStyle = "rule" | "accent-rule" | "bar" | "caps" | "underline" | "centered" | "filled" | "plain" | "side";
export type HeaderStyle = "plain" | "band" | "solid" | "split" | "rule";
export type SkillsLayout = "groups" | "inline" | "columns" | "tags";
export type ProjectPlacement = "section" | "under-job";
export type ContactField = "headline" | "email" | "phone" | "location";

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
  /** Makes the organization name clickable (company or institution website). */
  orgUrl?: string;
  /** Links shown on the entry: live preview, repository, certificate, paper... */
  links?: ResumeLink[];
  /** Overrides the document's company/institution placement for this entry. */
  orgPlacement?: OrgPlacement;
  /** Extra space above this entry, in points (may be negative). */
  spaceBefore?: number;
  pageBreakBefore?: boolean;
  /** Kept in the resume's editor but not printed. */
  hidden?: boolean;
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
  /** Simple list (languages, interests, references, "Label: value" personal details). */
  items?: string[];
  /** Extra space above this section, in points (may be negative). */
  spaceBefore?: number;
  pageBreakBefore?: boolean;
}

export type TemplateId =
  | "classic"
  | "modern"
  | "compact"
  | "executive"
  | "technical"
  | "minimal"
  | "elegant"
  | "bold"
  | "timeline"
  | "corporate"
  | "academic"
  | "photo"
  | "detailed"
  | "formal"
  | "modern-cv";
export type FontId =
  | "calibri"
  | "arial"
  | "helvetica"
  | "verdana"
  | "trebuchet"
  | "tahoma"
  | "georgia"
  | "garamond"
  | "palatino"
  | "times"
  | "cambria";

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
  /** Top and bottom page margin in millimetres (`margin` is left and right). */
  marginY: number;
  /** Space under section headings, between entries and between bullets, in points. */
  headingSpacing: number;
  entrySpacing: number;
  bulletSpacing: number;
  /** Name and section heading size relative to the base font size. */
  nameScale: number;
  headingScale: number;
  orgPlacement: OrgPlacement;
  datePlacement: DatePlacement;
  orgSeparator: "dash" | "pipe" | "comma" | "at";
  linkPlacement: "inline" | "below";
  showPhoto: boolean;
  photoShape: "portrait" | "rounded" | "circle";
  /** Photo width in millimetres. */
  photoSize: number;
  photoSide: "left" | "right";
  headingStyle: HeadingStyle;
  headerStyle: HeaderStyle;
  skillsLayout: SkillsLayout;
  bullet: string;
  /** Show "Tech: ..." under experience and project entries. */
  showTags: boolean;
  /** "accent" colors clickable links; "text" keeps them the same color as the text around them. */
  linkColor: "accent" | "text";
  /** Company projects in their own section, or listed under the job they were built at. */
  projectPlacement: ProjectPlacement;
  /** Print the company name beside each company project. */
  showProjectCompany: boolean;
  /** Header details left off this resume. */
  hiddenContact: ContactField[];
  contactSeparator: "|" | "•" | "·";
  /** Profile links on their own line, below email and phone. */
  linksOwnLine: boolean;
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
  /** How well the candidate matches, judged before writing anything. */
  fit?: FitAssessment;
  /** Every skill and qualification the posting asks for, for the skill-gap tracker. */
  requirements?: JobRequirement[];
}

export type FitLevel = "strong" | "good" | "partial" | "weak";

export interface FitAssessment {
  level: FitLevel;
  /** Rough chance of passing a recruiter's screening, 0–100. */
  score: number;
  /** One or two plain sentences. */
  verdict: string;
  reasons: string[];
  /** Hard requirements the profile clearly does not meet (degree, licence, years, field). */
  blockers: string[];
  /** What background, if the candidate has it, would change the verdict. */
  suggestion?: string;
}

export type RequirementType = "hard" | "soft" | "qualification";

export interface JobRequirement {
  /** Short canonical name, e.g. "Selenium", "Communication", "B.Ed". */
  skill: string;
  type: RequirementType;
  importance: "must" | "nice";
  /** Whether the profile showed it when the job was analyzed. */
  met: boolean;
}

/** A job posting the candidate analyzed, kept for the skill-gap tracker. */
export interface AnalyzedJob {
  id: string;
  /** Identifies the same posting when it is analyzed again. */
  key: string;
  title: string;
  company?: string;
  roleFamily?: string;
  jobId?: string;
  jobUrl?: string;
  /** Kept so a resume can be started from it later. */
  description?: string;
  analyzedAt: string;
  usedAI: boolean;
  fit?: FitAssessment;
  requirements: JobRequirement[];
  /** Resumes made for this job. */
  documentIds: string[];
}

export type SkillStatus = "learning" | "ignored";

export interface SkillDemand {
  key: string;
  skill: string;
  type: RequirementType;
  /** Jobs asking for it, and how many of those list it as required. */
  jobs: number;
  mustJobs: number;
  share: number;
  have: boolean;
  status?: SkillStatus;
  examples: { id: string; title: string; company?: string }[];
}

export interface SkillInsights {
  totalJobs: number;
  aiJobs: number;
  fitCounts: Record<FitLevel, number>;
  averageScore: number | null;
  missing: SkillDemand[];
  strengths: SkillDemand[];
  roles: { name: string; jobs: number; averageScore: number | null }[];
  jobs: (Omit<AnalyzedJob, "description" | "requirements"> & { missing: string[]; requirementCount: number; hasDescription: boolean })[];
  plan?: { text: string; generatedAt: string; jobsCount: number } | null;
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
  /** Projects built at a company; `organization` names the employer. */
  workprojects: ResumeEntry[];
  /** Personal, university and open-source projects. */
  projects: ResumeEntry[];
  education: ResumeEntry[];
  skills: SkillGroup[];
  certifications: ResumeEntry[];
  awards: ResumeEntry[];
  publications: ResumeEntry[];
  volunteer: ResumeEntry[];
  training: ResumeEntry[];
  memberships: ResumeEntry[];
  /** "Label: value" lines such as date of birth or nationality, used on CVs. Never sent to the AI writer. */
  personalDetails: string[];
  /** One reference per item; may span several lines. */
  references: string[];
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
