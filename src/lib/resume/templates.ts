import { FontId, ResumeDesign, ResumeFormat, SectionKind, TemplateId } from "@/types/resume";

/**
 * Every template is a single-column layout with real text, standard section headings and no
 * tables, columns, images or icons in the content, which is what applicant tracking systems
 * parse most reliably. Templates differ in typography, header layout and density.
 */

export interface TemplateStyle {
  id: TemplateId;
  name: string;
  description: string;
  bestFor: string;
  defaults: Omit<ResumeDesign, "template" | "paper" | "linkStyle" | "dateFormat">;
  nameCase: "normal" | "upper";
  nameScale: number;
  headlineStyle: "accent" | "muted";
  sectionTitle: "rule" | "accent-rule" | "bar" | "caps" | "underline";
  dateStyle: "right" | "inline";
  orgStyle: "same-line" | "next-line";
  skillsStyle: "groups" | "inline";
  showTags: boolean;
  bullet: string;
  preferredOrder?: SectionKind[];
}

export const FONTS: Record<FontId, { label: string; css: string; docx: string }> = {
  calibri: { label: "Calibri", css: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif", docx: "Calibri" },
  arial: { label: "Arial", css: "Arial, 'Liberation Sans', Helvetica, sans-serif", docx: "Arial" },
  helvetica: { label: "Helvetica", css: "Helvetica, 'Helvetica Neue', Arial, sans-serif", docx: "Helvetica" },
  georgia: { label: "Georgia", css: "Georgia, 'Times New Roman', serif", docx: "Georgia" },
  garamond: { label: "Garamond", css: "Garamond, 'EB Garamond', 'Times New Roman', serif", docx: "Garamond" },
  times: { label: "Times New Roman", css: "'Times New Roman', Times, 'Liberation Serif', serif", docx: "Times New Roman" },
  cambria: { label: "Cambria", css: "Cambria, Caladea, Georgia, serif", docx: "Cambria" },
};

export const ACCENT_COLORS = ["#1f2937", "#1d4ed8", "#0f766e", "#7c3aed", "#b91c1c", "#9a3412", "#0e7490", "#334155"];

export const TEMPLATES: TemplateStyle[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Centered header, serif type and ruled section headings. The traditional, safest choice.",
    bestFor: "Any industry, banks, government, corporate",
    defaults: { fontFamily: "cambria", fontSize: 10.5, lineHeight: 1.3, margin: 16, sectionSpacing: 10, accentColor: "#1f2937", headerAlign: "center" },
    nameCase: "upper",
    nameScale: 2.1,
    headlineStyle: "muted",
    sectionTitle: "rule",
    dateStyle: "right",
    orgStyle: "same-line",
    skillsStyle: "groups",
    showTags: false,
    bullet: "•",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Clean sans-serif with an accent color on your name and headings.",
    bestFor: "Tech, startups, product and design-adjacent roles",
    defaults: { fontFamily: "calibri", fontSize: 10.5, lineHeight: 1.3, margin: 15, sectionSpacing: 10, accentColor: "#1d4ed8", headerAlign: "left" },
    nameCase: "normal",
    nameScale: 2.3,
    headlineStyle: "accent",
    sectionTitle: "accent-rule",
    dateStyle: "right",
    orgStyle: "next-line",
    skillsStyle: "groups",
    showTags: true,
    bullet: "•",
  },
  {
    id: "compact",
    name: "Compact",
    description: "Tighter spacing and smaller margins to fit more on one page without looking crowded.",
    bestFor: "One-page resumes with a lot of experience",
    defaults: { fontFamily: "arial", fontSize: 9.5, lineHeight: 1.22, margin: 11, sectionSpacing: 7, accentColor: "#334155", headerAlign: "left" },
    nameCase: "normal",
    nameScale: 1.9,
    headlineStyle: "muted",
    sectionTitle: "caps",
    dateStyle: "right",
    orgStyle: "same-line",
    skillsStyle: "inline",
    showTags: false,
    bullet: "•",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Elegant serif with a strong summary and accent bars, for leadership and management roles.",
    bestFor: "Executive, management, consulting, business roles",
    defaults: { fontFamily: "garamond", fontSize: 11, lineHeight: 1.32, margin: 17, sectionSpacing: 11, accentColor: "#7c2d12", headerAlign: "center" },
    nameCase: "upper",
    nameScale: 2.2,
    headlineStyle: "accent",
    sectionTitle: "bar",
    dateStyle: "right",
    orgStyle: "same-line",
    skillsStyle: "inline",
    showTags: false,
    bullet: "▪",
  },
  {
    id: "technical",
    name: "Technical",
    description: "Skills up front and tech stacks listed under each role and project.",
    bestFor: "Software, data, AI/ML, QA and DevOps roles",
    defaults: { fontFamily: "helvetica", fontSize: 10, lineHeight: 1.28, margin: 14, sectionSpacing: 9, accentColor: "#0f766e", headerAlign: "left" },
    nameCase: "normal",
    nameScale: 2.2,
    headlineStyle: "accent",
    sectionTitle: "underline",
    dateStyle: "right",
    orgStyle: "same-line",
    skillsStyle: "groups",
    showTags: true,
    bullet: "–",
    preferredOrder: ["summary", "skills", "experience", "projects", "education", "certifications", "awards", "languages"],
  },
  {
    id: "academic",
    name: "Academic CV",
    description: "Multi-page CV layout with education first, research, publications and teaching.",
    bestFor: "Academia, research, teaching, scholarships, higher studies",
    defaults: { fontFamily: "times", fontSize: 11, lineHeight: 1.35, margin: 20, sectionSpacing: 12, accentColor: "#1f2937", headerAlign: "center" },
    nameCase: "normal",
    nameScale: 2.0,
    headlineStyle: "muted",
    sectionTitle: "rule",
    dateStyle: "inline",
    orgStyle: "next-line",
    skillsStyle: "groups",
    showTags: false,
    bullet: "•",
    preferredOrder: [
      "summary", "education", "research", "publications", "experience", "teaching", "projects",
      "awards", "certifications", "skills", "volunteer", "leadership", "languages", "references",
    ],
  },
];

export function getTemplate(id: TemplateId | string | undefined): TemplateStyle {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

export function designForTemplate(id: TemplateId, base?: Partial<ResumeDesign>): ResumeDesign {
  const t = getTemplate(id);
  return {
    template: t.id,
    paper: base?.paper || "a4",
    linkStyle: base?.linkStyle || "label",
    dateFormat: base?.dateFormat || "MMM YYYY",
    ...t.defaults,
  };
}

export const SECTION_TITLES: Record<SectionKind, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  awards: "Awards & Achievements",
  publications: "Publications",
  research: "Research Experience",
  teaching: "Teaching Experience",
  volunteer: "Volunteer Experience",
  leadership: "Leadership & Activities",
  languages: "Languages",
  interests: "Interests",
  references: "References",
  custom: "Additional Information",
};

export const DEFAULT_ORDER: Record<ResumeFormat, SectionKind[]> = {
  resume: ["summary", "experience", "projects", "skills", "education", "certifications", "awards", "languages"],
  cv: [
    "summary", "education", "experience", "research", "publications", "projects", "teaching", "skills",
    "certifications", "awards", "volunteer", "leadership", "languages", "interests", "references",
  ],
};

/** Section kinds that hold dated entries. */
export const ENTRY_KINDS: SectionKind[] = [
  "experience", "projects", "education", "certifications", "awards", "publications", "research", "teaching", "volunteer", "leadership",
];
export const LIST_KINDS: SectionKind[] = ["languages", "interests", "references"];
export const TEXT_KINDS: SectionKind[] = ["summary", "custom"];
