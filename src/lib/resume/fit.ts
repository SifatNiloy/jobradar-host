import { FitAssessment, FitLevel, JobRequirement, RequirementType } from "@/types/resume";
import { containsKeyword, normalizeKeyword } from "./keywords";

/**
 * Job fit and requirement helpers shared by the analysis (server) and the skill-gap tracker.
 */

const SOFT_SKILLS = [
  "communication", "leadership", "teamwork", "collaboration", "problem solving", "critical thinking", "time management",
  "adaptability", "flexibility", "stakeholder management", "presentation", "public speaking", "negotiation", "mentoring",
  "coaching", "attention to detail", "ownership", "accountability", "creativity", "customer service", "interpersonal",
  "empathy", "emotional intelligence", "decision making", "conflict resolution", "self motivated", "work ethic",
  "organization", "multitasking", "analytical thinking", "analytical skills", "learning agility", "curiosity", "initiative",
  "team leadership", "people management", "client relationship", "written communication", "verbal communication",
];

const QUALIFICATION_RE =
  /\b(b\.?\s?sc|m\.?\s?sc|bsc|msc|b\.?\s?ed|m\.?\s?ed|bachelor|master|mba|bba|phd|diploma|degree|certified|certification|certificate|licen[cs]e|ielts|toefl|cpa|acca|ca\b|cfa|pmp|hsc|ssc)\b/i;

export function classifyRequirement(skill: string): RequirementType {
  const k = normalizeKeyword(skill);
  if (QUALIFICATION_RE.test(skill)) return "qualification";
  if (SOFT_SKILLS.some((s) => k === s || k.startsWith(`${s} `) || k.endsWith(` ${s}`))) return "soft";
  return "hard";
}

/**
 * Grouping key so "REST APIs", "REST API" and "Communication skills" count as the same thing as
 * "REST API" and "Communication" across jobs.
 */
export function skillKey(skill: string): string {
  return normalizeKeyword(skill.replace(/\(.*?\)/g, " ").replace(/&/g, " and "))
    .replace(/\b(skills?|abilities|ability|knowledge of|experience (with|in)|proficiency in|strong|excellent|good)\b/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .join(" ")
    .trim();
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const strList = (v: unknown, max: number, len = 200) =>
  Array.isArray(v) ? v.map((x) => str(x, len)).filter(Boolean).slice(0, max) : [];

export const FIT_LEVELS: FitLevel[] = ["strong", "good", "partial", "weak"];

export function levelForScore(score: number): FitLevel {
  return score >= 75 ? "strong" : score >= 55 ? "good" : score >= 35 ? "partial" : "weak";
}

export function cleanFit(raw: unknown): FitAssessment | undefined {
  const r = (raw || {}) as Record<string, unknown>;
  const scoreRaw = typeof r.score === "number" ? r.score : Number(r.score);
  if (!r.level && !Number.isFinite(scoreRaw)) return undefined;
  const score = Number.isFinite(scoreRaw) ? Math.round(Math.min(100, Math.max(0, scoreRaw))) : 50;
  const level = FIT_LEVELS.includes(r.level as FitLevel) ? (r.level as FitLevel) : levelForScore(score);
  return {
    level,
    score,
    verdict: str(r.verdict, 500),
    reasons: strList(r.reasons, 6),
    blockers: strList(r.blockers, 6),
    suggestion: str(r.suggestion, 400) || undefined,
  };
}

export function cleanRequirements(raw: unknown): JobRequirement[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: JobRequirement[] = [];
  for (const item of raw) {
    const r = (item || {}) as Record<string, unknown>;
    const skill = str(r.skill, 60).replace(/\.$/, "");
    const key = skillKey(skill);
    if (!skill || !key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      skill,
      type: ["hard", "soft", "qualification"].includes(r.type as string) ? (r.type as RequirementType) : classifyRequirement(skill),
      importance: r.importance === "nice" ? "nice" : "must",
      met: r.met === true,
    });
  }
  return out.slice(0, 30);
}

/** Rule-based requirements and fit when AI is unavailable: dictionary keywords checked against the profile. */
export function fallbackFit(keywords: string[], profileText: string): { requirements: JobRequirement[]; fit: FitAssessment } {
  const norm = normalizeKeyword(profileText);
  const requirements = keywords.map((skill) => ({
    skill,
    type: classifyRequirement(skill),
    importance: "must" as const,
    met: containsKeyword(norm, skill),
  }));
  const met = requirements.filter((r) => r.met).length;
  const score = requirements.length ? Math.round((met / requirements.length) * 90) : 50;
  return {
    requirements,
    fit: {
      level: levelForScore(score),
      score,
      verdict: requirements.length
        ? `A quick keyword check (AI unavailable): your profile mentions ${met} of the ${requirements.length} skills this posting names. It cannot judge degree or experience requirements, so read the posting yourself.`
        : "Paste the job description to check how well you match.",
      reasons: [],
      blockers: [],
    },
  };
}

export const FIT_META: Record<FitLevel, { label: string; tone: "success" | "info" | "warning" | "danger" }> = {
  strong: { label: "Strong match", tone: "success" },
  good: { label: "Good match", tone: "info" },
  partial: { label: "Partial match", tone: "warning" },
  weak: { label: "Weak match", tone: "danger" },
};
