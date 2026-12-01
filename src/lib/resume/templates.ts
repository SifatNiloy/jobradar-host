import {
  FontId,
  HeaderStyle,
  HeadingStyle,
  ResumeDesign,
  ResumeFormat,
  SectionKind,
  SkillsLayout,
  TemplateId,
} from "@/types/resume";

/**
 * A template is a preset of design settings. Every setting can then be changed on its own in the
 * Design tab, so templates can be mixed and matched.
 *
 * All layouts keep a single reading order with real text and standard headings, which is what
 * applicant tracking systems parse most reliably. Colored blocks are background only.
 */

type StyleDefaults = Pick<
  ResumeDesign,
  | "fontFamily"
  | "fontSize"
  | "lineHeight"
  | "margin"
  | "sectionSpacing"
  | "accentColor"
  | "headerAlign"
  | "nameScale"
  | "headingStyle"
  | "headerStyle"
  | "skillsLayout"
  | "bullet"
  | "showTags"
  | "orgPlacement"
  | "datePlacement"
>;

export interface TemplateStyle {
  id: TemplateId;
  name: string;
  description: string;
  bestFor: string;
  /** CV layouts: offered first for CVs and show the photo by default. */
  cvOnly?: boolean;
  nameCase: "normal" | "upper";
  /** Name printed in the accent color. */
  nameAccent?: boolean;
  headlineStyle: "accent" | "muted";
  defaults: StyleDefaults;
  preferredOrder?: SectionKind[];
}

export const FONTS: Record<FontId, { label: string; css: string; docx: string }> = {
  calibri: { label: "Calibri", css: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif", docx: "Calibri" },
  arial: { label: "Arial", css: "Arial, 'Liberation Sans', Helvetica, sans-serif", docx: "Arial" },
  helvetica: { label: "Helvetica", css: "Helvetica, 'Helvetica Neue', Arial, sans-serif", docx: "Helvetica" },
  verdana: { label: "Verdana", css: "Verdana, 'DejaVu Sans', Geneva, sans-serif", docx: "Verdana" },
  trebuchet: { label: "Trebuchet MS", css: "'Trebuchet MS', 'Segoe UI', Arial, sans-serif", docx: "Trebuchet MS" },
  tahoma: { label: "Tahoma", css: "Tahoma, Verdana, 'Segoe UI', sans-serif", docx: "Tahoma" },
  georgia: { label: "Georgia", css: "Georgia, 'Times New Roman', serif", docx: "Georgia" },
  garamond: { label: "Garamond", css: "Garamond, 'EB Garamond', 'Times New Roman', serif", docx: "Garamond" },
  palatino: { label: "Palatino", css: "'Palatino Linotype', 'Book Antiqua', Palatino, serif", docx: "Palatino Linotype" },
  times: { label: "Times New Roman", css: "'Times New Roman', Times, 'Liberation Serif', serif", docx: "Times New Roman" },
  cambria: { label: "Cambria", css: "Cambria, Caladea, Georgia, serif", docx: "Cambria" },
};

export const ACCENT_COLORS = [
  "#1f2937", "#334155", "#1d4ed8", "#1e3a8a", "#4338ca", "#0f766e", "#0e7490", "#047857", "#7c3aed", "#b91c1c", "#9a3412", "#be185d",
];

export const BULLETS = ["•", "◦", "▪", "–", "›"];

export const HEADING_STYLES: { id: HeadingStyle; label: string }[] = [
  { id: "rule", label: "Dark line under" },
  { id: "accent-rule", label: "Colored line under" },
  { id: "underline", label: "Thin line under" },
  { id: "caps", label: "Small capitals" },
  { id: "bar", label: "Colored side bar" },
  { id: "centered", label: "Centered between lines" },
  { id: "filled", label: "Shaded strip" },
  { id: "plain", label: "Colored, no line" },
  { id: "side", label: "Left column" },
];

export const HEADER_STYLES: { id: HeaderStyle; label: string }[] = [
  { id: "plain", label: "Simple" },
  { id: "rule", label: "Double line under" },
  { id: "split", label: "Contact on the right" },
  { id: "band", label: "Tinted box" },
  { id: "solid", label: "Solid color" },
];

export const SKILLS_LAYOUTS: { id: SkillsLayout; label: string }[] = [
  { id: "groups", label: "Grouped lines" },
  { id: "inline", label: "Separated by dots" },
  { id: "columns", label: "Two columns" },
  { id: "tags", label: "Boxes" },
];

const T = (t: TemplateStyle) => t;

export const TEMPLATES: TemplateStyle[] = [
  T({
    id: "classic",
    name: "Classic",
    description: "Centered header, serif type and ruled section headings. The traditional, safest choice.",
    bestFor: "Any industry, banks, government, corporate",
    nameCase: "upper",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "cambria", fontSize: 10.5, lineHeight: 1.3, margin: 16, sectionSpacing: 10, accentColor: "#1f2937", headerAlign: "center",
      nameScale: 2.1, headingStyle: "rule", headerStyle: "plain", skillsLayout: "groups", bullet: "•", showTags: false,
      orgPlacement: "same-line", datePlacement: "right",
    },
  }),
  T({
    id: "modern",
    name: "Modern",
    description: "Clean sans-serif with an accent color on your name and headings.",
    bestFor: "Tech, startups, product and design-adjacent roles",
    nameCase: "normal",
    nameAccent: true,
    headlineStyle: "accent",
    defaults: {
      fontFamily: "calibri", fontSize: 10.5, lineHeight: 1.3, margin: 15, sectionSpacing: 10, accentColor: "#1d4ed8", headerAlign: "left",
      nameScale: 2.3, headingStyle: "accent-rule", headerStyle: "plain", skillsLayout: "groups", bullet: "•", showTags: true,
      orgPlacement: "next-line", datePlacement: "right",
    },
  }),
  T({
    id: "compact",
    name: "Compact",
    description: "Tighter spacing and smaller margins to fit more on one page without looking crowded.",
    bestFor: "One-page resumes with a lot of experience",
    nameCase: "normal",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "arial", fontSize: 9.5, lineHeight: 1.22, margin: 11, sectionSpacing: 7, accentColor: "#334155", headerAlign: "left",
      nameScale: 1.9, headingStyle: "caps", headerStyle: "plain", skillsLayout: "inline", bullet: "•", showTags: false,
      orgPlacement: "same-line", datePlacement: "right",
    },
  }),
  T({
    id: "minimal",
    name: "Minimal",
    description: "Lots of white space, light colored headings and no lines. Calm and modern.",
    bestFor: "Design-aware tech, product, research and writing roles",
    nameCase: "normal",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "helvetica", fontSize: 10, lineHeight: 1.38, margin: 17, sectionSpacing: 13, accentColor: "#475569", headerAlign: "left",
      nameScale: 2.5, headingStyle: "plain", headerStyle: "plain", skillsLayout: "inline", bullet: "–", showTags: false,
      orgPlacement: "next-line", datePlacement: "right",
    },
  }),
  T({
    id: "elegant",
    name: "Elegant",
    description: "Centered headings between fine lines, a double rule under the header and classic serif type.",
    bestFor: "Management, law, education, hospitality and client-facing roles",
    nameCase: "normal",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "palatino", fontSize: 10.5, lineHeight: 1.32, margin: 17, sectionSpacing: 11, accentColor: "#1f2937", headerAlign: "center",
      nameScale: 2.4, headingStyle: "centered", headerStyle: "rule", skillsLayout: "groups", bullet: "◦", showTags: false,
      orgPlacement: "same-line", datePlacement: "right",
    },
  }),
  T({
    id: "bold",
    name: "Bold",
    description: "Solid color header and shaded section headings. Confident and easy to scan.",
    bestFor: "Sales, marketing, business development and startups",
    nameCase: "normal",
    headlineStyle: "accent",
    defaults: {
      fontFamily: "calibri", fontSize: 10.5, lineHeight: 1.3, margin: 14, sectionSpacing: 10, accentColor: "#1e3a8a", headerAlign: "left",
      nameScale: 2.4, headingStyle: "filled", headerStyle: "solid", skillsLayout: "groups", bullet: "•", showTags: true,
      orgPlacement: "next-line", datePlacement: "right",
    },
  }),
  T({
    id: "timeline",
    name: "Timeline",
    description: "Dates in a column on the left, so your career path reads like a timeline.",
    bestFor: "Steady career progression, engineering and operations",
    nameCase: "normal",
    nameAccent: true,
    headlineStyle: "accent",
    defaults: {
      fontFamily: "helvetica", fontSize: 10, lineHeight: 1.3, margin: 15, sectionSpacing: 10, accentColor: "#4338ca", headerAlign: "left",
      nameScale: 2.2, headingStyle: "accent-rule", headerStyle: "plain", skillsLayout: "columns", bullet: "•", showTags: true,
      orgPlacement: "next-line", datePlacement: "left",
    },
  }),
  T({
    id: "corporate",
    name: "Corporate",
    description: "Name on the left, contact details stacked on the right, and skills in two columns.",
    bestFor: "Banking, consulting, finance, corporate and MNC roles",
    nameCase: "upper",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "arial", fontSize: 10.5, lineHeight: 1.3, margin: 15, sectionSpacing: 10, accentColor: "#1e40af", headerAlign: "left",
      nameScale: 2.1, headingStyle: "underline", headerStyle: "split", skillsLayout: "columns", bullet: "▪", showTags: false,
      orgPlacement: "same-line", datePlacement: "right",
    },
  }),
  T({
    id: "executive",
    name: "Executive",
    description: "Elegant serif with a strong summary and accent bars, for leadership and management roles.",
    bestFor: "Executive, management, consulting, business roles",
    nameCase: "upper",
    headlineStyle: "accent",
    defaults: {
      fontFamily: "garamond", fontSize: 11, lineHeight: 1.32, margin: 17, sectionSpacing: 11, accentColor: "#7c2d12", headerAlign: "center",
      nameScale: 2.2, headingStyle: "bar", headerStyle: "plain", skillsLayout: "inline", bullet: "▪", showTags: false,
      orgPlacement: "same-line", datePlacement: "right",
    },
  }),
  T({
    id: "technical",
    name: "Technical",
    description: "Skills up front and tech stacks listed under each role and project.",
    bestFor: "Software, data, AI/ML, QA and DevOps roles",
    nameCase: "normal",
    nameAccent: true,
    headlineStyle: "accent",
    defaults: {
      fontFamily: "helvetica", fontSize: 10, lineHeight: 1.28, margin: 14, sectionSpacing: 9, accentColor: "#0f766e", headerAlign: "left",
      nameScale: 2.2, headingStyle: "underline", headerStyle: "plain", skillsLayout: "groups", bullet: "–", showTags: true,
      orgPlacement: "same-line", datePlacement: "right",
    },
    preferredOrder: ["summary", "skills", "experience", "workprojects", "projects", "education", "certifications", "awards", "languages"],
  }),
  T({
    id: "academic",
    name: "Academic CV",
    description: "Multi-page CV layout with education first, research, publications and teaching.",
    bestFor: "Academia, research, teaching, scholarships, higher studies",
    nameCase: "normal",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "times", fontSize: 11, lineHeight: 1.35, margin: 20, sectionSpacing: 12, accentColor: "#1f2937", headerAlign: "center",
      nameScale: 2.0, headingStyle: "rule", headerStyle: "plain", skillsLayout: "groups", bullet: "•", showTags: false,
      orgPlacement: "next-line", datePlacement: "inline",
    },
    preferredOrder: [
      "summary", "education", "research", "publications", "experience", "teaching", "workprojects", "projects",
      "awards", "certifications", "skills", "volunteer", "leadership", "languages", "references",
    ],
  }),
  T({
    id: "photo",
    name: "Professional CV",
    description: "Tinted header with your photo, accent headings and generous spacing across several pages.",
    bestFor: "Job CVs with a photo: Bangladesh, Middle East, Europe",
    cvOnly: true,
    nameCase: "upper",
    nameAccent: true,
    headlineStyle: "accent",
    defaults: {
      fontFamily: "calibri", fontSize: 11, lineHeight: 1.35, margin: 16, sectionSpacing: 13, accentColor: "#0e7490", headerAlign: "left",
      nameScale: 2.2, headingStyle: "bar", headerStyle: "band", skillsLayout: "groups", bullet: "•", showTags: true,
      orgPlacement: "next-line", datePlacement: "right",
    },
  }),
  T({
    id: "modern-cv",
    name: "Modern CV",
    description: "Solid color header with your photo, timeline dates and skills in boxes.",
    bestFor: "Tech, startups, creative and international CVs",
    cvOnly: true,
    nameCase: "normal",
    headlineStyle: "accent",
    defaults: {
      fontFamily: "calibri", fontSize: 10.5, lineHeight: 1.35, margin: 15, sectionSpacing: 12, accentColor: "#0f766e", headerAlign: "left",
      nameScale: 2.4, headingStyle: "accent-rule", headerStyle: "solid", skillsLayout: "tags", bullet: "•", showTags: true,
      orgPlacement: "next-line", datePlacement: "left",
    },
  }),
  T({
    id: "formal",
    name: "Formal CV",
    description: "Traditional CV: centered name, double rule, shaded headings, photo and personal details.",
    bestFor: "Bangladesh government, banks, NGOs, schools and universities",
    cvOnly: true,
    nameCase: "upper",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "times", fontSize: 11, lineHeight: 1.4, margin: 18, sectionSpacing: 13, accentColor: "#1f2937", headerAlign: "center",
      nameScale: 2.1, headingStyle: "filled", headerStyle: "rule", skillsLayout: "groups", bullet: "•", showTags: false,
      orgPlacement: "next-line", datePlacement: "right",
    },
  }),
  T({
    id: "detailed",
    name: "Detailed CV",
    description: "Section titles in a left column with a roomy, formal multi-page layout and photo.",
    bestFor: "Formal CVs: government, NGO, banking, higher studies",
    cvOnly: true,
    nameCase: "normal",
    headlineStyle: "muted",
    defaults: {
      fontFamily: "georgia", fontSize: 10.5, lineHeight: 1.38, margin: 15, sectionSpacing: 14, accentColor: "#1f2937", headerAlign: "left",
      nameScale: 2.3, headingStyle: "side", headerStyle: "plain", skillsLayout: "groups", bullet: "•", showTags: false,
      orgPlacement: "next-line", datePlacement: "below",
    },
  }),
];

/** Templates offered for a format. CV layouts come first when writing a CV. */
export function templatesFor(format: ResumeFormat): TemplateStyle[] {
  if (format === "resume") return TEMPLATES.filter((t) => !t.cvOnly);
  const rank = (t: TemplateStyle) => (t.cvOnly ? 0 : t.id === "academic" ? 1 : 2);
  return [...TEMPLATES].sort((a, b) => rank(a) - rank(b));
}

export const defaultTemplate = (format: ResumeFormat): TemplateId => (format === "cv" ? "photo" : "classic");

export function getTemplate(id: TemplateId | string | undefined): TemplateStyle {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

/** The template's default design. `base` carries over the choices that survive a template change. */
export function designForTemplate(id: TemplateId, base?: Partial<ResumeDesign>): ResumeDesign {
  const t = getTemplate(id);
  const d = t.defaults;
  const spacing = Math.round(d.sectionSpacing * 0.45 * 2) / 2;
  return {
    template: t.id,
    paper: base?.paper || "a4",
    linkStyle: base?.linkStyle || "label",
    dateFormat: base?.dateFormat || "MMM YYYY",
    ...d,
    marginY: d.margin,
    headingSpacing: spacing,
    entrySpacing: spacing,
    bulletSpacing: 1,
    headingScale: ["caps", "plain", "side"].includes(d.headingStyle) ? 1 : 1.08,
    orgSeparator: base?.orgSeparator || "dash",
    linkPlacement: base?.linkPlacement || "inline",
    linkColor: base?.linkColor || "accent",
    projectPlacement: base?.projectPlacement || "section",
    showProjectCompany: base?.showProjectCompany ?? true,
    hiddenContact: base?.hiddenContact || [],
    contactSeparator: base?.contactSeparator || "|",
    linksOwnLine: base?.linksOwnLine ?? false,
    showPhoto: t.cvOnly ? true : (base?.showPhoto ?? false),
    photoShape: base?.photoShape || "rounded",
    photoSize: base?.photoSize || 30,
    photoSide: base?.photoSide || "right",
  };
}

export const SECTION_TITLES: Record<SectionKind, string> = {
  summary: "Summary",
  experience: "Experience",
  workprojects: "Professional Projects",
  projects: "Personal Projects",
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
  training: "Training",
  conferences: "Conferences & Seminars",
  memberships: "Professional Memberships",
  competencies: "Core Competencies",
  personal: "Personal Details",
  declaration: "Declaration",
  custom: "Additional Information",
};

export const DEFAULT_ORDER: Record<ResumeFormat, SectionKind[]> = {
  resume: ["summary", "experience", "workprojects", "projects", "skills", "education", "certifications", "awards", "languages"],
  cv: [
    "summary", "experience", "education", "research", "publications", "workprojects", "projects", "teaching", "skills", "competencies",
    "training", "certifications", "conferences", "awards", "memberships", "volunteer", "leadership", "languages",
    "interests", "personal", "references", "declaration",
  ],
};

export const SECTION_KINDS = Object.keys(SECTION_TITLES) as SectionKind[];

export const DEFAULT_DECLARATION =
  "I hereby declare that the information given above is true and correct to the best of my knowledge and belief.";

/** Section kinds that hold dated entries. */
export const ENTRY_KINDS: SectionKind[] = [
  "experience", "workprojects", "projects", "education", "certifications", "awards", "publications", "research", "teaching", "volunteer", "leadership",
  "training", "conferences", "memberships",
];
export const LIST_KINDS: SectionKind[] = ["languages", "interests", "references", "competencies", "personal"];
export const TEXT_KINDS: SectionKind[] = ["summary", "custom", "declaration"];
