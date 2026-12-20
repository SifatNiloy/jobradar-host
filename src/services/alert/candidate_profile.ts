import fs from "fs";
import path from "path";
import { DEFAULT_USER_PROFILE, UserProfile } from "@/types/profile";

/**
 * Single source of truth for WHO the Telegram alert is personalized for.
 * The web dashboard is not affected by anything in this file.
 */
export interface AlertCandidate {
  location: string;
  education: {
    bachelor: string;
    master: string;
    /** Bachelor's CGPA is below this value (4.00 scale): postings demanding at least this are skipped. */
    bachelorCgpaBelow: number;
  };
  experienceYears: number;
  /** Postings that require MORE than this many years of experience are skipped ("4 years", "4+ years"). */
  maxRequiredExperienceYears: number;
  languages: string[];
  /** Career interests, included in the AI screening prompt. */
  interests: string[];
  /** Current situation, used to make notes relevant right now. */
  situation: string;
  /** Skills used for the "Matches:" line in alerts and the AI eligibility prompt. */
  skills: string[];
  /** Extra "Matches:" labels, as { label, pattern } with `pattern` a regex source (case-insensitive). */
  extraSkillMatchers: Array<{ label: string; pattern: string }>;
}

/** Neutral placeholder used when no private candidate profile is configured. */
const DEFAULT_CANDIDATE: AlertCandidate = {
  location: "Dhaka, Bangladesh",
  education: { bachelor: "Bachelor's degree", master: "Master's degree", bachelorCgpaBelow: 3.0 },
  experienceYears: 2,
  maxRequiredExperienceYears: 3,
  languages: ["English", "Bengali"],
  interests: ["Software engineering", "Data and AI", "Remote work"],
  situation: "Looking for a well-paid role that builds a long-term career.",
  skills: ["Python", "TypeScript", "JavaScript", "REST APIs", "PostgreSQL", "Docker", "Git", "CI/CD", "AWS"],
  extraSkillMatchers: [],
};

/**
 * Who the alert is personalized for. This is personal data, so it is NOT stored in the repository:
 * it comes from the ALERT_CANDIDATE_JSON environment variable (a GitHub Actions secret in CI) or the
 * gitignored file data/alert_candidate.json (local runs). Missing fields fall back to the defaults above.
 */
function loadCandidate(): AlertCandidate {
  let raw: Partial<AlertCandidate> = {};
  try {
    const fromEnv = process.env.ALERT_CANDIDATE_JSON;
    const file = path.join(process.env.JOBRADAR_DATA_DIR || path.join(process.cwd(), "data"), "alert_candidate.json");
    if (fromEnv) raw = JSON.parse(fromEnv);
    else if (fs.existsSync(file)) raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    console.warn("[alert] Could not read the private candidate profile, using defaults:", err);
  }
  return {
    ...DEFAULT_CANDIDATE,
    ...raw,
    education: { ...DEFAULT_CANDIDATE.education, ...(raw.education ?? {}) },
  };
}

export const ALERT_CANDIDATE: AlertCandidate = loadCandidate();

/** Text matchers for each skill (lower-case), used to show which of the candidate's skills a job mentions. */
const SKILL_MATCHERS: Array<{ label: string; pattern: RegExp }> = [
  { label: "Python", pattern: /\bpython\b/i },
  { label: "TypeScript", pattern: /\btypescript\b/i },
  { label: "JavaScript", pattern: /\bjavascript\b|\bnode\.?js\b/i },
  { label: "LangChain", pattern: /\blangchain\b|\blanggraph\b/i },
  { label: "LLMs", pattern: /\bllms?\b|large language model|openai|gemini|llama|qwen|gpt-?\d|claude/i },
  { label: "RAG", pattern: /\brag\b|retrieval[- ]augmented/i },
  { label: "Embeddings / Vector DB", pattern: /embedding|vector (?:db|database|store|search)|pinecone|weaviate|qdrant|milvus|pgvector|chroma|faiss/i },
  { label: "Semantic Search", pattern: /semantic search/i },
  { label: "FastAPI", pattern: /\bfastapi\b/i },
  { label: "REST APIs", pattern: /\brest(?:ful)?\b|\bapis?\b/i },
  { label: "Auth (JWT/RBAC)", pattern: /\bjwt\b|\brbac\b|oauth|authentication/i },
  { label: "WebSockets", pattern: /websocket/i },
  { label: "NumPy/Pandas", pattern: /\bnumpy\b|\bpandas\b/i },
  { label: "Scikit-learn", pattern: /scikit|sklearn/i },
  { label: "Hugging Face", pattern: /hugging ?face|transformers/i },
  { label: "Machine Learning", pattern: /machine learning|\bml\b/i },
  { label: "Data Analysis", pattern: /data analy|exploratory data|\beda\b|statistic/i },
  { label: "PostgreSQL", pattern: /postgres/i },
  { label: "MongoDB", pattern: /mongo/i },
  { label: "SQL", pattern: /\bsql\b|mysql/i },
  { label: "Redis", pattern: /\bredis\b/i },
  { label: "Docker", pattern: /\bdocker\b|container/i },
  { label: "CI/CD", pattern: /ci\/cd|github actions|jenkins|gitlab ci/i },
  { label: "Git", pattern: /\bgit\b|github|gitlab/i },
  { label: "AWS", pattern: /\baws\b|amazon web services/i },
];

export function matchCandidateSkills(text: string, max = 5): string[] {
  const matched: string[] = [];
  const extra = ALERT_CANDIDATE.extraSkillMatchers.map((m) => ({ label: m.label, pattern: new RegExp(m.pattern, "i") }));
  for (const { label, pattern } of [...SKILL_MATCHERS, ...extra]) {
    if (pattern.test(text)) matched.push(label);
    if (matched.length >= max) break;
  }
  return matched;
}

/**
 * UserProfile handed to the shared discovery engine. In CI there is no data/profile.json,
 * so without this the engine would fall back to a placeholder React/Next.js profile.
 */
export function buildAlertUserProfile(): UserProfile {
  return {
    ...DEFAULT_USER_PROFILE,
    id: "alert-candidate",
    title: "Software Engineer",
    yearsOfExperience: ALERT_CANDIDATE.experienceYears,
    seniorityLevel: "junior",
    currentLocation: ALERT_CANDIDATE.location,
    preferredCountries: ["Bangladesh", "Remote / Worldwide"],
    remotePreference: "any",
    preferredTitles: ["Software Engineer", "AI Engineer", "Machine Learning Engineer", "Data Scientist", "Backend Developer"],
    education: [
      { id: "edu-msc", degree: ALERT_CANDIDATE.education.master, institution: "", fieldOfStudy: "" },
      { id: "edu-bsc", degree: ALERT_CANDIDATE.education.bachelor, institution: "", fieldOfStudy: "", grade: `Below ${ALERT_CANDIDATE.education.bachelorCgpaBelow.toFixed(2)} / 4.00` },
    ],
    qualifications: [],
    skills: ALERT_CANDIDATE.skills.map((name, i) => ({
      id: `alert-sk-${i}`,
      name,
      confidence: 7,
      sortOrder: i + 1,
    })),
    updatedAt: new Date().toISOString(),
  };
}

/** Compact profile summary for the AI eligibility prompt. */
export function describeCandidateForPrompt(): string {
  const c = ALERT_CANDIDATE;
  return [
    `- Location: ${c.location}. No foreign work visa or citizenship.`,
    `- Education: ${c.education.master}; ${c.education.bachelor} (Bachelor's CGPA is BELOW ${c.education.bachelorCgpaBelow.toFixed(2)} on a 4.00 scale).`,
    `- Experience: about ${c.experienceYears} years as a Software / AI engineer (Python, FastAPI, TypeScript, LLM apps, RAG).`,
    `- Languages: ${c.languages.join(", ")}.`,
    `- Skills: ${c.skills.join(", ")}.`,
    `- Situation: ${c.situation}`,
    `- Career interests: ${c.interests.join("; ")}.`,
  ].join("\n");
}
