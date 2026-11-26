import { DEFAULT_USER_PROFILE, UserProfile } from "@/types/profile";

/**
 * Single source of truth for WHO the Telegram alert is personalized for.
 * The web dashboard is not affected by anything in this file.
 *
 * Edit this file to change what the alert considers "a job I can apply for".
 */
export const ALERT_CANDIDATE = {
  location: "Dhaka, Bangladesh",
  education: {
    bachelor: "B.Sc. in Physics",
    master: "M.Sc. in Computer Science",
    /** Bachelor's CGPA is below this value (4.00 scale): postings demanding at least this are skipped. */
    bachelorCgpaBelow: 3.0,
  },
  experienceYears: 2,
  /** Postings that require MORE than this many years of experience are skipped. */
  maxRequiredExperienceYears: 4,
  languages: ["English (fluent)", "Bengali (native)"],
  /** Career interests: the AI uses these to write the personal "why apply" note for each job. */
  interests: [
    "AI / LLM engineering (RAG, agents, LangChain, multi-provider LLM apps) and AI security",
    "Machine learning, data science and analytics",
    "Cybersecurity (SOC), enterprise IT and compliance-heavy infrastructure",
    "Stable, prestigious careers in Bangladeshi banks, telecoms and MNCs (MTO / graduate programs)",
    "Teaching Physics, Mathematics and ICT in Bangla- and English-medium schools and colleges",
    "Remote AI-training and evaluation gigs (STEM and Bangla) that pay in dollars from Dhaka",
    "Revenue skills: paid ads, SEO / GEO (generative-engine optimisation) and B2B / tech sales",
    "Export trade and physical commerce in Bangladesh",
    "A salaried PhD or fully funded Master's in Europe (e.g. Germany) in CS, AI or Physics",
  ],
  /** Current situation, used to make notes relevant right now. */
  situation:
    "Lives in Dhaka with about 2 years of hands-on software / AI engineering experience. Wants a role that pays well now and builds a future-proof, internationally valuable career; open to switching tracks when the path is promising.",
  /** Skills used for the "Matches:" line in alerts and the AI eligibility prompt. */
  skills: [
    "Python", "TypeScript", "JavaScript",
    "LangChain", "LLM Integration", "OpenAI", "Gemini", "LLaMA", "Qwen", "Sentence Transformers",
    "RAG", "Vector Embeddings", "Semantic Search",
    "FastAPI", "REST APIs", "API Gateway", "JWT", "RBAC", "Multi-Tenant Auth", "WebSockets", "Streaming Responses",
    "NumPy", "Pandas", "Scikit-learn", "Hugging Face", "LLM Evaluation", "Exploratory Data Analysis",
    "PostgreSQL", "MongoDB", "Vector Databases", "Redis",
    "Docker", "Git", "GitHub", "CI/CD", "Postman", "AWS",
  ],
} as const;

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
  { label: "Physics", pattern: /physics|পদার্থ/i },
  { label: "Mathematics", pattern: /\bmath|গণিত/i },
  { label: "English + Bengali", pattern: /bengali|bangla(?! medium)/i },
];

export function matchCandidateSkills(text: string, max = 5): string[] {
  const matched: string[] = [];
  for (const { label, pattern } of SKILL_MATCHERS) {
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
    title: "Software & AI Engineer",
    yearsOfExperience: ALERT_CANDIDATE.experienceYears,
    seniorityLevel: "junior",
    currentLocation: ALERT_CANDIDATE.location,
    preferredCountries: ["Bangladesh", "Remote / Worldwide"],
    remotePreference: "any",
    preferredTitles: ["Software Engineer", "AI Engineer", "Machine Learning Engineer", "Data Scientist", "Backend Developer"],
    education: [
      { id: "edu-msc", degree: ALERT_CANDIDATE.education.master, institution: "", fieldOfStudy: "Computer Science" },
      { id: "edu-bsc", degree: ALERT_CANDIDATE.education.bachelor, institution: "", fieldOfStudy: "Physics", grade: "Below 3.00 / 4.00" },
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
