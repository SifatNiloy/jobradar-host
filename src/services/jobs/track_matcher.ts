import { RoleCategory } from "@/types/job";
import { UserProfile } from "@/types/profile";

export interface JobLike {
  title: string;
  description?: string | null;
  requiredSkills?: string[] | null;
  preferredSkills?: string[] | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  employmentType?: string | null;
  seniorityLevel?: string | null;
  match?: {
    skillScore?: number;
    overallScore?: number;
  } | null;
}

const NON_TECH_EXCLUSIONS = [
  "claims coordinator", "claims process", "process coordinator", "receptionist",
  "office assistant", "administrative assistant", "accountant", "accounting clerk",
  "sales executive", "tele sales", "telesales", "customer care", "customer service",
  "nurse", "doctor", "cashier", "waiter", "driver", "warehouse worker", "security guard",
  "civil engineer", "mechanical engineer", "electrical technician", "plumber",
  "audio engineer", "audio technician", "sound engineer", "sound technician",
  "acoustic engineer", "recording engineer", "hardware engineer", "chemical engineer",
  "structural engineer", "materials engineer", "petroleum engineer", "mining engineer",
  "marine engineer", "field service engineer"
];

/**
 * Validates whether a job belongs strictly to the requested discovery track.
 * Used identically by:
 * 1. Discover worker (filters out cross-track jobs before saving/returning)
 * 2. Search scrapers (verifies raw items against track criteria)
 * 3. GET /api/jobs (ensures the feed matches the user's selected track)
 */
export function isJobInTrack(
  job: JobLike,
  rawTrack: RoleCategory | string = "all",
  profile?: UserProfile
): boolean {
  const track = (rawTrack || "all").toLowerCase().trim();
  if (track === "all" || track === "all_tech") return true;

  const titleLower = (job.title || "").toLowerCase();
  const descLower = (job.description || "").toLowerCase();
  const reqSkills = (job.requiredSkills || []).map((s) => s.toLowerCase());
  const prefSkills = (job.preferredSkills || []).map((s) => s.toLowerCase());
  const allSkills = [...reqSkills, ...prefSkills];
  const fullText = `${titleLower} ${allSkills.join(" ")} ${descLower}`;
  const sourceLower = (job.sourceName || "").toLowerCase();
  const urlLower = (job.sourceUrl || "").toLowerCase();

  // Reject explicit non-tech roles
  if (NON_TECH_EXCLUSIONS.some((b) => titleLower.includes(b))) {
    return false;
  }

  // 1. TRACK: MY SKILLS ONLY
  if (track === "my_skills") {
    const userSkills = (profile?.skills || []).map((s) => s.name.toLowerCase().trim()).filter(Boolean);
    const preferredTitles = (profile?.preferredTitles || []).map((t) => t.toLowerCase().trim()).filter(Boolean);

    // If profile has no skills or titles yet, allow all
    if (userSkills.length === 0 && preferredTitles.length === 0) {
      return true;
    }

    // A. Check for title match against preferred titles
    const titleMatches = preferredTitles.some((prefTitle) => {
      const words = prefTitle.split(/\s+/).filter((w) => w.length > 2);
      return words.every((w) => titleLower.includes(w)) || titleLower.includes(prefTitle);
    });

    // B. Check for skill overlaps with profile skills
    const matchedSkills = userSkills.filter((skill) => {
      const skillNorm = skill.replace(/[\.\-]/g, " ");
      return (
        allSkills.some((js) => js.includes(skill) || skill.includes(js)) ||
        titleLower.includes(skill) ||
        new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(fullText) ||
        new RegExp(`\\b${skillNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(fullText)
      );
    });

    // C. Check AI match score if available
    const hasPositiveScore = (job.match?.skillScore || 0) > 0 || (job.match?.overallScore || 0) >= 30;

    return titleMatches || matchedSkills.length > 0 || hasPositiveScore;
  }

  // 2. TRACK: ALL SOFTWARE ENGINEERING JOBS
  if (track === "software_engineering" || track === "swe" || track === "mern" || track === "python") {
    const sweKeywords = [
      "software engineer", "software developer", "developer", "full stack", "fullstack",
      "frontend", "front-end", "backend", "back-end", "web developer", "programmer", "sde",
      "solutions engineer", "applications developer", "python developer", "python engineer",
      "javascript", "typescript", "react", "next.js", "nextjs", "node", "nodejs", "mern",
      "vue", "angular", "go developer", "golang", "rust developer", "rust engineer",
      "php", "laravel", "symfony", "java developer", "java engineer", "spring boot",
      "c#", ".net", "dotnet", "c++", "ruby", "rails", "mobile developer", "ios developer",
      "android developer", "flutter", "react native", "api developer", "embedded software",
      "systems engineer", "firmware", "web engineer"
    ];

    // Must have a SWE role keyword in title or skills
    const hasSweKeyword = sweKeywords.some(
      (kw) => titleLower.includes(kw) || allSkills.some((s) => s.includes(kw))
    );

    const softwareContextWords = [
      "software", "systems", "platform", "infrastructure", "backend", "frontend",
      "fullstack", "full stack", "web", "application", "cloud", "devops",
      "sre", "reliability", "qa", "test", "automation", "embedded", "firmware",
      "mobile", "security", "data", "ml", "ai"
    ];
    const isSoftwareContextEngineer =
      titleLower.includes("engineer") &&
      softwareContextWords.some((w) => titleLower.includes(w));

    return hasSweKeyword || isSoftwareContextEngineer;
  }

  // 3. TRACK: AI ENGINEERING JOBS (STRICT ISOLATION)
  if (track === "ai_engineering" || track === "ai" || track === "ml_ai") {
    const aiTitleKeywords = [
      "ai engineer", "artificial intelligence engineer", "ai developer", "ai specialist",
      "ai architect", "prompt engineer", "prompt engineering", "llm engineer", "llm developer",
      "genai", "generative ai", "ai solutions", "ai agent", "ai agents", "ai research engineer",
      "applied ai", "rag engineer", "forward deployed ai", "ai application", "ai software engineer",
      "ai product engineer", "ai workflow", "llmops", "cognitive engineer", "foundation model",
      "agentic", "ai trainer", "ai/ml engineer", "ai / ml engineer"
    ];

    const hasAiTitle = aiTitleKeywords.some((kw) => titleLower.includes(kw));
    if (hasAiTitle) return true;

    // AI skills in job definition
    const aiSkills = [
      "prompt engineering", "generative ai", "genai", "llm", "large language models",
      "langchain", "llamaindex", "rag", "ai agents", "openai", "anthropic", "claude api",
      "gemini api", "autonomous agents", "fine-tuning", "llmops", "transformer models"
    ];
    const hasAiSkill = allSkills.some((s) => aiSkills.some((askill) => s === askill || s.includes(askill)));

    // Explicit description evidence of AI application / engineering
    const hasAiDescription =
      descLower.includes("prompt engineer") ||
      descLower.includes("generative ai") ||
      descLower.includes("large language model") ||
      descLower.includes("ai agent") ||
      descLower.includes("langchain") ||
      descLower.includes("llamaindex") ||
      descLower.includes("retrieval-augmented generation") ||
      (titleLower.includes("ai") && (titleLower.includes("engineer") || titleLower.includes("developer")));

    return hasAiSkill || hasAiDescription;
  }

  // 4. TRACK: DATA ENGINEERING JOBS
  if (track === "data_engineering" || track === "data") {
    const dataKeywords = [
      "data engineer", "data engineering", "data platform", "etl developer", "etl engineer",
      "big data", "data pipeline", "database engineer", "data warehouse", "analytics engineer",
      "bi engineer", "spark developer", "snowflake engineer", "databricks engineer",
      "airflow", "dbt developer", "kafka engineer", "hadoop engineer", "data lake", "sql developer"
    ];

    const hasDataTitle = dataKeywords.some((kw) => titleLower.includes(kw));
    if (hasDataTitle) return true;

    const dataSkills = [
      "data engineering", "etl", "snowflake", "databricks", "spark", "pyspark",
      "apache airflow", "dbt", "apache kafka", "hadoop", "data pipeline", "data warehouse"
    ];
    const hasDataSkill = allSkills.some((s) => dataSkills.some((dskill) => s.includes(dskill)));
    const hasDataText = descLower.includes("data pipeline") || descLower.includes("etl pipeline") || descLower.includes("data warehouse");

    return hasDataSkill || hasDataText;
  }

  // 5. TRACK: MACHINE LEARNING JOBS
  if (track === "machine_learning" || track === "ml") {
    const mlKeywords = [
      "machine learning", "ml engineer", "mlops", "deep learning", "computer vision",
      "cv engineer", "nlp engineer", "natural language processing", "ml researcher",
      "applied scientist", "research scientist", "model training", "reinforcement learning",
      "ml scientist", "neural network", "speech recognition"
    ];

    const hasMlTitle = mlKeywords.some((kw) => titleLower.includes(kw));
    if (hasMlTitle) return true;

    const mlSkills = [
      "machine learning", "deep learning", "pytorch", "tensorflow", "keras",
      "computer vision", "nlp", "mlops", "scikit-learn", "hugging face"
    ];
    const hasMlSkill = allSkills.some((s) => mlSkills.some((mskill) => s.includes(mskill)));
    const hasMlText = descLower.includes("machine learning model") || descLower.includes("model training") || descLower.includes("deep neural network");

    return hasMlSkill || hasMlText;
  }

  // 6. TRACK: DEVOPS JOBS
  if (track === "devops" || track === "sre" || track === "cloud") {
    const devopsKeywords = [
      "devops", "sre", "site reliability", "platform engineer", "cloud engineer",
      "infrastructure engineer", "cloud architect", "devsecops", "systems administrator",
      "sysadmin", "release engineer", "kubernetes administrator"
    ];

    const hasDevopsTitle = devopsKeywords.some((kw) => titleLower.includes(kw));
    if (hasDevopsTitle) return true;

    const devopsSkills = [
      "devops", "kubernetes", "docker", "terraform", "ansible", "ci/cd", "ci-cd",
      "helm", "prometheus", "grafana", "aws cloudformation", "site reliability"
    ];
    const hasDevopsSkill = allSkills.some((s) => devopsSkills.some((dskill) => s.includes(dskill)));

    return hasDevopsSkill;
  }

  // 7. TRACK: ANNOTATION JOBS (PHOTO, VIDEO, AUDIO, TEXT)
  if (track === "annotation" || track === "data_annotation") {
    const annotKeywords = [
      "annotation", "annotator", "data annotation", "data labeler", "data labeling",
      "photo annotation", "image annotation", "video annotation", "audio annotation",
      "speech annotation", "transcription", "transcriptionist", "ai trainer",
      "model evaluation", "rlhf", "model evaluator", "content rater", "content moderator",
      "quality rater", "evaluator", "data entry", "crowd worker", "data rater"
    ];

    const isAnnotationSource =
      sourceLower.includes("dataannotation") ||
      sourceLower.includes("outlier") ||
      sourceLower.includes("mindrift") ||
      sourceLower.includes("alignerr") ||
      sourceLower.includes("freehire") ||
      urlLower.includes("dataannotation.tech") ||
      urlLower.includes("outlier.ai") ||
      urlLower.includes("mindrift.ai") ||
      urlLower.includes("alignerr.com") ||
      urlLower.includes("freehire.me");

    const hasAnnotTitle = annotKeywords.some((kw) => titleLower.includes(kw));
    const hasAnnotSkill = allSkills.some((s) => annotKeywords.some((k) => s.includes(k)));
    const hasAnnotText = annotKeywords.some((kw) => descLower.includes(kw));

    return hasAnnotTitle || hasAnnotSkill || isAnnotationSource || hasAnnotText;
  }

  if (track === "internship") {
    return (
      job.employmentType === "internship" ||
      job.seniorityLevel === "junior" ||
      titleLower.includes("intern") ||
      titleLower.includes("trainee") ||
      titleLower.includes("entry level") ||
      titleLower.includes("junior")
    );
  }

  return true;
}

/**
 * Returns optimized titles, target skills, and search keywords tailored for a track.
 */
export function getTrackTargetConfig(track: RoleCategory | string, profile?: UserProfile) {
  const normTrack = (track || "all").toLowerCase().trim();

  switch (normTrack) {
    case "ai_engineering":
    case "ai":
    case "ml_ai":
      return {
        label: "AI Engineering Jobs",
        primarySkill: "AI Engineer",
        targetSkills: ["AI Engineer", "LLM", "Prompt Engineering", "Generative AI", "AI Agents", "LangChain", "RAG", "PyTorch"],
        targetTitles: ["AI Engineer", "Prompt Engineer", "LLM Engineer", "Generative AI Engineer", "AI Developer", "AI Specialist"],
        searchQueries: [
          '"AI Engineer" hiring 2026',
          '"Generative AI" developer hiring 2026',
          '"Prompt Engineer" hiring 2026',
          '"LLM" developer engineer hiring 2026',
          '"AI Agents" engineer 2026'
        ]
      };

    case "software_engineering":
    case "swe":
    case "mern":
    case "python":
      return {
        label: "Software Engineering Jobs",
        primarySkill: "Software Engineer",
        targetSkills: ["Software Engineer", "Full Stack", "Backend", "Frontend", "Python", "JavaScript", "React", "Node.js", "Go", "Rust", "Java", "PHP", "Laravel"],
        targetTitles: ["Software Engineer", "Full Stack Developer", "Backend Developer", "Frontend Developer", "Web Developer"],
        searchQueries: [
          '"Software Engineer" hiring 2026',
          '"Full Stack Developer" hiring 2026',
          '"Backend Developer" hiring 2026',
          '"Frontend Developer" hiring 2026'
        ]
      };

    case "data_engineering":
    case "data":
      return {
        label: "Data Engineering Jobs",
        primarySkill: "Data Engineer",
        targetSkills: ["Data Engineer", "ETL", "Snowflake", "Databricks", "Spark", "SQL", "Airflow", "dbt", "Data Pipeline"],
        targetTitles: ["Data Engineer", "Big Data Engineer", "ETL Developer", "Data Platform Engineer"],
        searchQueries: [
          '"Data Engineer" hiring 2026',
          '"ETL Developer" hiring 2026',
          '"Big Data Engineer" hiring 2026',
          '"Snowflake" "Databricks" data engineer 2026'
        ]
      };

    case "machine_learning":
    case "ml":
      return {
        label: "Machine Learning Jobs",
        primarySkill: "Machine Learning",
        targetSkills: ["Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "Computer Vision", "NLP", "MLOps"],
        targetTitles: ["Machine Learning Engineer", "ML Engineer", "Deep Learning Engineer", "NLP Engineer"],
        searchQueries: [
          '"Machine Learning Engineer" hiring 2026',
          '"MLOps Engineer" hiring 2026',
          '"Deep Learning Engineer" hiring 2026'
        ]
      };

    case "devops":
    case "sre":
    case "cloud":
      return {
        label: "DevOps Jobs",
        primarySkill: "DevOps",
        targetSkills: ["DevOps", "Kubernetes", "Docker", "Terraform", "AWS", "CI/CD", "Linux", "GCP", "SRE"],
        targetTitles: ["DevOps Engineer", "Site Reliability Engineer", "Platform Engineer", "Cloud Engineer"],
        searchQueries: [
          '"DevOps Engineer" hiring 2026',
          '"Site Reliability Engineer" SRE hiring 2026',
          '"Cloud Engineer" Kubernetes AWS 2026'
        ]
      };

    case "annotation":
    case "data_annotation":
      return {
        label: "Annotation Jobs",
        primarySkill: "Data Annotation",
        targetSkills: ["Data Annotation", "Photo Annotation", "Video Annotation", "Audio Annotation", "AI Trainer", "Data Labeler", "Model Evaluator"],
        targetTitles: ["Data Annotator", "AI Trainer", "Data Labeler", "Content Annotator", "Model Evaluator", "RLHF Specialist"],
        searchQueries: [
          '"Data Annotation" hiring 2026',
          '"AI Trainer" hiring 2026',
          '"Data Labeler" hiring 2026',
          '"Audio Annotation" OR "Video Annotation" 2026'
        ]
      };

    case "my_skills":
    default:
      const userSkills = (profile?.skills || []).map((s) => s.name);
      return {
        label: "My Skills Only",
        primarySkill: userSkills[0] || "Software Engineer",
        targetSkills: userSkills.length > 0 ? userSkills : ["React.js", "Next.js", "TypeScript", "Node.js"],
        targetTitles: profile?.preferredTitles && profile.preferredTitles.length > 0
          ? profile.preferredTitles
          : ["Software Engineer", "Full Stack Developer"],
        searchQueries: [
          `"${userSkills[0] || 'Software Engineer'}" hiring 2026`
        ]
      };
  }
}
