import fs from "node:fs";
import { createHash } from "node:crypto";
import {
  AnalyzedJob,
  CareerProfile,
  FitLevel,
  JobRequirement,
  RequirementType,
  ResumeDocument,
  ResumeTarget,
  SkillDemand,
  SkillInsights,
  SkillStatus,
  TargetAnalysis,
} from "@/types/resume";
import { dataFile, readJson, updateJson, writeJson } from "@/server/json-store";
import { containsKeyword, normalizeKeyword } from "@/lib/resume/keywords";
import { FIT_LEVELS, classifyRequirement, skillKey } from "@/lib/resume/fit";
import { newId } from "@/lib/resume/text";
import { aiText } from "./ai";
import { careerText } from "./tailor";

/**
 * Skill-gap tracker. Every job posting the candidate analyzes is kept with the skills and
 * qualifications it asks for. Adding them up across jobs shows what the market they are aiming at
 * wants most, and which of those things their profile does not show yet.
 */

const FILE = () => dataFile("skill_insights.json");
const RESUMES_FILE = () => dataFile("resumes.json");
const MAX_JOBS = 400;

interface Store {
  jobs: AnalyzedJob[];
  status: Record<string, SkillStatus>;
  plan?: SkillInsights["plan"];
}

const emptyStore = (): Store => ({ jobs: [], status: {} });

/** A posting is worth tracking when it is a real job: from the database, or with a pasted description. */
export function isTrackable(target: ResumeTarget): boolean {
  return Boolean(target.jobId || (target.jobDescription || "").trim().length >= 200);
}

function jobKey(target: ResumeTarget): string {
  if (target.jobId) return `job:${target.jobId}`;
  const basis = normalizeKeyword(`${target.jobTitle}|${target.company || ""}|${(target.jobDescription || "").slice(0, 4000)}`);
  return `pasted:${createHash("sha1").update(basis).digest("hex").slice(0, 16)}`;
}

function fromAnalysis(target: ResumeTarget, analysis: TargetAnalysis, usedAI: boolean, previous?: AnalyzedJob): AnalyzedJob {
  return {
    id: previous?.id || newId("aj"),
    key: jobKey(target),
    title: target.jobTitle,
    company: target.company || undefined,
    roleFamily: analysis.roleFamily || undefined,
    jobId: target.jobId,
    jobUrl: target.jobUrl,
    description: (target.jobDescription || "").slice(0, 15000) || undefined,
    analyzedAt: new Date().toISOString(),
    usedAI,
    fit: analysis.fit,
    requirements: analysis.requirements || [],
    documentIds: previous?.documentIds || [],
  };
}

/** Resumes made before the tracker existed still count: their saved analyses seed it once. */
function backfill(): Store {
  const docs = readJson<ResumeDocument[]>(RESUMES_FILE(), () => []).value;
  const store = emptyStore();
  for (const doc of Array.isArray(docs) ? docs : []) {
    if (!doc.analysis || !isTrackable(doc.target)) continue;
    const analysis: TargetAnalysis = {
      ...doc.analysis,
      requirements:
        doc.analysis.requirements ||
        doc.analysis.keywords.map((skill) => ({ skill, type: classifyRequirement(skill), importance: "must" as const, met: false })),
    };
    const job = fromAnalysis(doc.target, analysis, doc.generatedBy === "ai");
    if (store.jobs.some((j) => j.key === job.key)) continue;
    store.jobs.push({ ...job, analyzedAt: doc.createdAt, documentIds: [doc.id] });
  }
  return store;
}

function load(): Store {
  if (!fs.existsSync(FILE())) writeJson(FILE(), backfill());
  const value = readJson<Store>(FILE(), emptyStore).value;
  return { jobs: Array.isArray(value?.jobs) ? value.jobs : [], status: value?.status || {}, plan: value?.plan || null };
}

function mutate(fn: (store: Store) => void) {
  load();
  updateJson<Store>(FILE(), emptyStore, (draft) => {
    draft.jobs ||= [];
    draft.status ||= {};
    fn(draft);
    return draft;
  });
}

/** Saves (or refreshes) a job's analysis. Returns null for role-only targets without a posting. */
export function recordAnalysis(target: ResumeTarget, analysis: TargetAnalysis, usedAI: boolean): AnalyzedJob | null {
  if (!isTrackable(target)) return null;
  const key = jobKey(target);
  let saved: AnalyzedJob | null = null;
  mutate((store) => {
    const i = store.jobs.findIndex((j) => j.key === key);
    // A rule-based re-check must not overwrite a better AI analysis of the same posting.
    if (i >= 0 && store.jobs[i].usedAI && !usedAI) {
      saved = store.jobs[i];
      return;
    }
    saved = fromAnalysis(target, analysis, usedAI, i >= 0 ? store.jobs[i] : undefined);
    if (i >= 0) store.jobs.splice(i, 1);
    store.jobs.unshift(saved);
    store.jobs = store.jobs.slice(0, MAX_JOBS);
  });
  return saved;
}

export function linkDocument(analyzedJobId: string, documentId: string) {
  mutate((store) => {
    const job = store.jobs.find((j) => j.id === analyzedJobId);
    if (job && !job.documentIds.includes(documentId)) job.documentIds.push(documentId);
  });
}

export function getAnalyzedJob(id: string): AnalyzedJob | null {
  return load().jobs.find((j) => j.id === id) || null;
}

export function removeAnalyzedJob(id: string) {
  mutate((store) => {
    store.jobs = store.jobs.filter((j) => j.id !== id);
  });
}

export function setSkillStatus(key: string, status: SkillStatus | null) {
  mutate((store) => {
    if (status) store.status[key] = status;
    else delete store.status[key];
  });
}

/** Adds a skill the candidate now has to the career profile, so it stops counting as a gap. */
export function addSkillToProfile(career: CareerProfile, skill: string, type: RequirementType): CareerProfile {
  if (type === "qualification") {
    career.facts.push({ id: newId("fact"), question: "Qualifications", answer: `Has ${skill}`, addedAt: new Date().toISOString() });
    return career;
  }
  const groupName = type === "soft" ? "Soft skills" : "Additional skills";
  let group = career.skills.find((g) => g.name.toLowerCase() === groupName.toLowerCase());
  if (!group) {
    group = { id: newId("skg"), name: groupName, skills: [] };
    career.skills.push(group);
  }
  if (!group.skills.some((s) => skillKey(s) === skillKey(skill))) group.skills.push(skill);
  return career;
}

interface Tally {
  names: Map<string, number>;
  types: Map<RequirementType, number>;
  jobs: Set<string>;
  must: Set<string>;
  metByAI: boolean;
  examples: AnalyzedJob[];
}

const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
const top = <K,>(m: Map<K, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];

export function getInsights(career: CareerProfile | null): SkillInsights {
  const store = load();
  const profile = career ? normalizeKeyword(careerText(career)) : "";
  const total = store.jobs.length;

  const tallies = new Map<string, Tally>();
  for (const job of store.jobs) {
    for (const req of job.requirements) {
      const key = skillKey(req.skill);
      if (!key) continue;
      const t: Tally = tallies.get(key) || { names: new Map(), types: new Map(), jobs: new Set(), must: new Set(), metByAI: false, examples: [] };
      t.names.set(req.skill, (t.names.get(req.skill) || 0) + 1);
      t.types.set(req.type, (t.types.get(req.type) || 0) + 1);
      if (!t.jobs.has(job.id)) {
        t.jobs.add(job.id);
        if (t.examples.length < 6) t.examples.push(job);
      }
      if (req.importance === "must") t.must.add(job.id);
      if (req.met && job.usedAI) t.metByAI = true;
      tallies.set(key, t);
    }
  }

  const demand: SkillDemand[] = [...tallies.entries()].map(([key, t]) => {
    const skill = top(t.names);
    return {
      key,
      skill,
      type: top(t.types),
      jobs: t.jobs.size,
      mustJobs: t.must.size,
      share: total ? t.jobs.size / total : 0,
      have: t.metByAI || (profile ? containsKeyword(profile, skill) : false),
      status: store.status[key],
      examples: t.examples.map((j) => ({ id: j.id, title: j.title, company: j.company })),
    };
  });
  const byDemand = (a: SkillDemand, b: SkillDemand) => b.jobs - a.jobs || b.mustJobs - a.mustJobs || a.skill.localeCompare(b.skill);
  const haveOf = new Map(demand.map((d) => [d.key, d.have]));

  const fitCounts = Object.fromEntries(FIT_LEVELS.map((l) => [l, 0])) as Record<FitLevel, number>;
  for (const job of store.jobs) if (job.fit) fitCounts[job.fit.level]++;

  const roles = new Map<string, { name: string; scores: number[]; jobs: number }>();
  for (const job of store.jobs) {
    const name = job.roleFamily || job.title;
    const key = normalizeKeyword(name);
    const r = roles.get(key) || { name, scores: [], jobs: 0 };
    r.jobs++;
    if (job.fit) r.scores.push(job.fit.score);
    roles.set(key, r);
  }

  return {
    totalJobs: total,
    aiJobs: store.jobs.filter((j) => j.usedAI).length,
    fitCounts,
    averageScore: average(store.jobs.filter((j) => j.fit).map((j) => j.fit!.score)),
    missing: demand.filter((d) => !d.have).sort(byDemand),
    strengths: demand.filter((d) => d.have).sort(byDemand),
    roles: [...roles.values()]
      .sort((a, b) => b.jobs - a.jobs)
      .slice(0, 8)
      .map((r) => ({ name: r.name, jobs: r.jobs, averageScore: average(r.scores) })),
    jobs: store.jobs.map(({ description, requirements, ...job }) => ({
      ...job,
      hasDescription: Boolean(description),
      requirementCount: requirements.length,
      missing: requirements
        .filter((r) => !haveOf.get(skillKey(r.skill)) && store.status[skillKey(r.skill)] !== "ignored")
        .sort((a, b) => (a.importance === b.importance ? 0 : a.importance === "must" ? -1 : 1))
        .map((r) => r.skill)
        .slice(0, 8),
    })),
    plan: store.plan || null,
  };
}

/** For the fit check: how often this job's missing skills come up across all analyzed jobs. */
export function trackerFor(job: AnalyzedJob, career: CareerProfile | null) {
  const insights = getInsights(career);
  const counts = new Map(insights.missing.filter((d) => d.status !== "ignored").map((d) => [d.key, d]));
  const missing = job.requirements
    .map((r) => counts.get(skillKey(r.skill)))
    .filter((d): d is SkillDemand => Boolean(d))
    .sort((a, b) => b.jobs - a.jobs)
    .slice(0, 5)
    .map((d) => ({ skill: d.skill, jobs: d.jobs }));
  return { totalJobs: insights.totalJobs, missing };
}

/** A personal learning plan from the aggregated gaps, written by the AI coach. */
export async function generatePlan(career: CareerProfile | null): Promise<SkillInsights | null> {
  const insights = getInsights(career);
  if (!insights.totalJobs) return insights;
  const line = (d: SkillDemand) => `- ${d.skill} (${d.type}): ${d.jobs} of ${insights.totalJobs} jobs, required in ${d.mustJobs}${d.status === "learning" ? ", already learning" : ""}`;
  const active = insights.missing.filter((d) => d.status !== "ignored");
  const profile = career
    ? [
        `Headline: ${career.basics.headline}`,
        `Experience: ${career.experience.map((e) => `${e.title} at ${e.organization}`).join("; ")}`,
        `Education: ${career.education.map((e) => `${e.title}, ${e.organization}`).join("; ")}`,
        `Skills: ${career.skills.flatMap((g) => g.skills).join(", ")}`,
      ].join("\n")
    : "(no career profile yet)";

  const result = await aiText(
    `You are a frank, practical career mentor. The candidate below analyzed ${insights.totalJobs} job postings they want to apply for.
Using ONLY the data below, write a short personal learning plan.

CANDIDATE:
${profile}

ROLES THEY ARE TARGETING (jobs, average fit score 0-100):
${insights.roles.map((r) => `- ${r.name}: ${r.jobs} jobs, fit ${r.averageScore ?? "n/a"}`).join("\n")}

FIT ACROSS ALL JOBS: strong ${insights.fitCounts.strong}, good ${insights.fitCounts.good}, partial ${insights.fitCounts.partial}, weak ${insights.fitCounts.weak}

MOST REQUESTED THINGS THEIR PROFILE DOES NOT SHOW (hard skills, soft skills, qualifications):
${active.slice(0, 30).map(line).join("\n") || "(none)"}

STRENGTHS EMPLOYERS ASK FOR THAT THEY ALREADY HAVE:
${insights.strengths.slice(0, 15).map(line).join("\n") || "(none)"}

Write in plain text with these headings, each starting with "## ":
## Where you stand
2-4 sentences: which of their target roles they are competitive for now, and which are a stretch, with the numbers.
## Learn next
The 3-5 hard skills or qualifications to work on first, in priority order. For each, a "- " bullet with: why (how many jobs ask),
how to learn it (name well-known free resources such as official documentation or courses; never invent URLs), one small
portfolio project that would prove it, and a realistic time estimate.
## Show these soft skills
2-3 "- " bullets on soft skills employers ask for and how to demonstrate them on a resume or in interviews with real examples.
## Already your edge
1-2 sentences on the in-demand strengths to lead with.
Be specific and honest. Under 450 words. No markdown other than "## " headings, "- " bullets and **bold**.`,
    { maxTokens: 2500, temperature: 0.5, timeoutMs: 60_000 }
  );
  if (!result) return null;
  mutate((store) => {
    store.plan = { text: result.text, generatedAt: new Date().toISOString(), jobsCount: insights.totalJobs };
  });
  return getInsights(career);
}

export type { JobRequirement };
