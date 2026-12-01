import { AtsCheck, AtsReport, ResumeDocument, ResumeEntry } from "@/types/resume";
import { containsKeyword, extractKeywords, normalizeKeyword } from "./keywords";
import { headerContent } from "./layout";
import { resumeToPlainText, stripInline } from "./text";

const WEAK_OPENERS = ["responsible for", "worked on", "helped", "assisted with", "duties included", "involved in", "tasked with"];
const PRONOUN_RE = /\b(i|me|my|mine|we|our)\b/i;
const NUMBER_RE = /(\d|%|\$|৳|tk\.?\s?\d|\bk\b|\bm\b)/i;
const STANDARD_TITLES = [
  "summary", "professional summary", "profile", "objective", "experience", "work experience", "professional experience",
  "employment", "projects", "professional projects", "personal projects", "company projects", "work projects", "education",
  "skills", "technical skills", "core competencies", "certifications", "licenses",
  "awards", "achievements", "publications", "research", "teaching", "volunteer", "leadership", "activities", "languages",
  "interests", "references", "additional information", "training", "conferences & seminars", "professional memberships",
  "personal details", "declaration", "awards & achievements", "research experience", "teaching experience",
  "volunteer experience", "leadership & activities",
];

function allBullets(doc: ResumeDocument): string[] {
  return doc.sections
    .filter((s) => s.visible && ["experience", "workprojects", "projects", "research", "teaching", "volunteer", "leadership"].includes(s.kind))
    .flatMap((s) => (s.entries || []).filter((e) => !e.hidden).flatMap((e) => e.bullets))
    .map((b) => stripInline(b).trim())
    .filter(Boolean);
}

function words(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Deterministic ATS-readiness report: keyword coverage against the target plus structural
 * checks that recruiters and parsers care about. Runs in the browser on every edit.
 */
export function analyzeAts(doc: ResumeDocument, targetKeywords?: string[]): AtsReport {
  const text = resumeToPlainText(doc);
  const norm = normalizeKeyword(text);
  const wordCount = words(text);

  const keywords = (
    targetKeywords && targetKeywords.length > 0
      ? targetKeywords
      : doc.target.jobDescription
        ? extractKeywords(doc.target.jobDescription)
        : []
  ).filter((k, i, arr) => arr.findIndex((x) => normalizeKeyword(x) === normalizeKeyword(k)) === i);

  const matchedKeywords = keywords.filter((k) => containsKeyword(norm, k));
  const missingKeywords = keywords.filter((k) => !containsKeyword(norm, k));
  const keywordScore = keywords.length ? Math.round((matchedKeywords.length / keywords.length) * 100) : 0;

  const checks: AtsCheck[] = [];
  const shown = headerContent(doc.basics, doc.design);
  const b = { ...doc.basics, ...shown };
  const visible = doc.sections.filter((s) => s.visible).map((s) => ({ ...s, entries: s.entries?.filter((e) => !e.hidden) }));
  const has = (kind: string) => visible.some((s) => s.kind === kind && ((s.entries?.length || 0) > 0 || s.text || s.skillGroups?.length || s.items?.length));

  checks.push({
    id: "contact",
    label: "Contact details",
    status: b.email && b.phone ? "pass" : b.email ? "warn" : "fail",
    detail: b.email && b.phone ? "Email and phone are present." : b.email ? "Add a phone number." : "Add an email address so recruiters can reach you.",
  });

  const hasLinkedIn = b.links.some((l) => l.kind === "linkedin");
  checks.push({
    id: "links",
    label: "Profile links",
    status: hasLinkedIn ? "pass" : "warn",
    detail: hasLinkedIn ? `${b.links.length} clickable link${b.links.length === 1 ? "" : "s"} in the header.` : "Add your LinkedIn URL; most recruiters check it.",
  });

  const summary = visible.find((s) => s.kind === "summary")?.text || "";
  const summaryWords = words(stripInline(summary));
  checks.push({
    id: "summary",
    label: "Summary",
    status: summaryWords >= 25 && summaryWords <= 90 ? "pass" : summaryWords === 0 ? "warn" : "warn",
    detail:
      summaryWords === 0
        ? "Add a 2–4 sentence summary aimed at the target role."
        : summaryWords < 25
          ? "The summary is very short; mention your focus, years of experience and strongest result."
          : summaryWords > 90
            ? "Shorten the summary to 2–4 sentences (under ~90 words)."
            : `${summaryWords} words, a good length.`,
  });

  const hasWork = has("experience") || has("workprojects") || has("projects");
  checks.push({
    id: "sections",
    label: "Core sections",
    status: hasWork ? (has("education") && has("skills") ? "pass" : "warn") : "fail",
    detail:
      hasWork
        ? has("education") && has("skills")
          ? "Experience, education and skills are all present."
          : `Add ${[!has("education") && "education", !has("skills") && "skills"].filter(Boolean).join(" and ")}.`
        : "Add work experience or projects.",
  });

  const nonStandard = visible.filter((s) => !STANDARD_TITLES.includes(s.title.trim().toLowerCase()));
  checks.push({
    id: "headings",
    label: "Standard headings",
    status: nonStandard.length === 0 ? "pass" : "warn",
    detail:
      nonStandard.length === 0
        ? "Section headings use names ATS parsers recognize."
        : `Rename ${nonStandard.map((s) => `“${s.title}”`).join(", ")} to a standard heading (e.g. Experience, Skills).`,
  });

  const entries: ResumeEntry[] = visible.filter((s) => s.kind === "experience").flatMap((s) => s.entries || []);
  const undated = entries.filter((e) => !e.startDate && !e.endDate && !e.current);
  checks.push({
    id: "dates",
    label: "Dates on every role",
    status: entries.length === 0 ? "warn" : undated.length === 0 ? "pass" : "fail",
    detail:
      entries.length === 0
        ? "No experience entries yet."
        : undated.length === 0
          ? "Every role has dates."
          : `Add dates to: ${undated.map((e) => e.title || "untitled role").join(", ")}.`,
  });

  const bullets = allBullets(doc);
  const quantified = bullets.filter((x) => NUMBER_RE.test(x)).length;
  const quantRatio = bullets.length ? quantified / bullets.length : 0;
  checks.push({
    id: "impact",
    label: "Measurable impact",
    status: bullets.length === 0 ? "warn" : quantRatio >= 0.35 ? "pass" : quantRatio >= 0.15 ? "warn" : "fail",
    detail: bullets.length
      ? `${quantified} of ${bullets.length} bullets include a number. Aim for at least a third (users, %, time saved, revenue).`
      : "Add bullet points describing what you achieved.",
  });

  const weak = bullets.filter((x) => WEAK_OPENERS.some((w) => x.toLowerCase().startsWith(w)));
  const pronouns = bullets.filter((x) => PRONOUN_RE.test(x));
  checks.push({
    id: "verbs",
    label: "Strong action verbs",
    status: weak.length === 0 && pronouns.length === 0 ? "pass" : "warn",
    detail:
      weak.length === 0 && pronouns.length === 0
        ? "Bullets start with action verbs and avoid personal pronouns."
        : [
            weak.length ? `${weak.length} bullet${weak.length === 1 ? "" : "s"} start with weak phrases like “Responsible for”.` : "",
            pronouns.length ? `${pronouns.length} use “I/my/we”.` : "",
          ]
            .filter(Boolean)
            .join(" "),
  });

  const long = bullets.filter((x) => words(x) > 32);
  checks.push({
    id: "bullet-length",
    label: "Concise bullets",
    status: long.length === 0 ? "pass" : "warn",
    detail: long.length === 0 ? "Bullets are scannable (under ~30 words)." : `${long.length} bullet${long.length === 1 ? " is" : "s are"} over 32 words; split or tighten them.`,
  });

  if (doc.format === "resume") {
    checks.push({
      id: "length",
      label: "One-page length",
      status: wordCount <= 750 ? (wordCount >= 250 ? "pass" : "warn") : "warn",
      detail:
        wordCount > 750
          ? `${wordCount} words; one-page resumes are usually 400–700 words.`
          : wordCount < 250
            ? `${wordCount} words; add more detail about your impact.`
            : `${wordCount} words.`,
    });
  }

  if (doc.format === "resume" && doc.design.showPhoto && b.photo) {
    checks.push({
      id: "photo",
      label: "Photo on a resume",
      status: "warn",
      detail: "Many employers, especially abroad, prefer resumes without a photo. Turn it off in Design unless the job asks for one.",
    });
  }

  const guessed = [...b.links, ...visible.flatMap((s) => (s.entries || []).flatMap((e) => e.links || []))].filter((l) => l.unverified);
  if (guessed.length) {
    checks.push({
      id: "unverified-links",
      label: "Unchecked links",
      status: "fail",
      detail: `Open and confirm: ${guessed.map((l) => l.url).join(", ")}`,
    });
  }

  if (keywords.length) {
    checks.push({
      id: "keywords",
      label: "Keyword coverage",
      status: keywordScore >= 70 ? "pass" : keywordScore >= 45 ? "warn" : "fail",
      detail: `${matchedKeywords.length} of ${keywords.length} target keywords appear in the resume.`,
    });
  }

  const checkScore = checks.reduce((s, c) => s + (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0), 0) / checks.length;
  const score = Math.round(keywords.length ? keywordScore * 0.45 + checkScore * 100 * 0.55 : checkScore * 100);

  return { score, keywordScore, matchedKeywords, missingKeywords, checks, wordCount };
}
