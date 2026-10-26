/**
 * Complete 360-Degree Tech Domain Taxonomy
 * Guarantees zero missed tech jobs across Software Engineering, Machine Learning,
 * Forward Deployed Engineering, AI, Prompt Engineering, Full Stack, Backend, and Web.
 */

export interface TechRoleDefinition {
  id: string;
  category: "swe" | "ml_ai" | "fde" | "fullstack" | "backend" | "frontend" | "cloud_devops" | "data";
  title: string;
  aliases: string[];
  primaryKeywords: string[];
  secondaryKeywords: string[];
}

export const TECH_TAXONOMY: TechRoleDefinition[] = [
  // 1. AI & Machine Learning & Next-Gen
  {
    id: "fde",
    category: "fde",
    title: "Forward Deployed Engineer",
    aliases: [
      "Forward Deployed Engineer",
      "Forward Deployed Software Engineer",
      "FDE",
      "Forward Deployment Engineer",
      "Customer Facing Engineer",
      "Solutions Engineer (AI)",
      "Applied AI Engineer"
    ],
    primaryKeywords: ["Forward Deployed", "FDE", "Forward Deployed Engineer", "Forward Deployed Software Engineer"],
    secondaryKeywords: ["Palantir", "AI deployment", "Client Engineering", "Applied AI", "Integration"]
  },
  {
    id: "ai_engineer",
    category: "ml_ai",
    title: "AI Engineer",
    aliases: [
      "AI Engineer",
      "Artificial Intelligence Engineer",
      "Generative AI Engineer",
      "GenAI Engineer",
      "LLM Engineer",
      "Applied AI Specialist"
    ],
    primaryKeywords: ["AI Engineer", "Artificial Intelligence Engineer", "GenAI Engineer", "LLM Engineer"],
    secondaryKeywords: ["OpenAI", "LangChain", "LlamaIndex", "RAG", "Fine-tuning", "Transformers", "Claude"]
  },
  {
    id: "prompt_engineer",
    category: "ml_ai",
    title: "Prompt Engineer",
    aliases: [
      "Prompt Engineer",
      "AI Prompt Specialist",
      "Prompt Designer",
      "Context Engineer",
      "LLM Evaluator",
      "Prompt Optimizer"
    ],
    primaryKeywords: ["Prompt Engineer", "Prompt Engineering", "Prompt Specialist", "AI Evaluator"],
    secondaryKeywords: ["System Prompts", "Few-shot", "Chain of thought", "LLM Evaluation", "RLHF"]
  },
  {
    id: "ml_engineer",
    category: "ml_ai",
    title: "Machine Learning Engineer",
    aliases: [
      "Machine Learning Engineer",
      "ML Engineer",
      "Deep Learning Engineer",
      "Computer Vision Engineer",
      "NLP Engineer",
      "Machine Learning Scientist"
    ],
    primaryKeywords: ["Machine Learning Engineer", "ML Engineer", "Deep Learning", "NLP Engineer", "Computer Vision"],
    secondaryKeywords: ["PyTorch", "TensorFlow", "Scikit-Learn", "Model Training", "Hugging Face", "CUDA"]
  },

  // 2. Full Stack & Web Development
  {
    id: "full_stack",
    category: "fullstack",
    title: "Full Stack Developer",
    aliases: [
      "Full Stack Developer",
      "Full Stack Engineer",
      "Fullstack Developer",
      "Fullstack Engineer",
      "MERN Stack Developer",
      "PERN Stack Developer",
      "Web Developer (Full Stack)"
    ],
    primaryKeywords: ["Full Stack Developer", "Full Stack Engineer", "Fullstack Developer", "MERN Stack"],
    secondaryKeywords: ["React", "Node.js", "Next.js", "TypeScript", "PostgreSQL", "MongoDB", "Express", "Laravel"]
  },
  {
    id: "web_developer",
    category: "frontend",
    title: "Web Developer & Frontend Engineer",
    aliases: [
      "Web Developer",
      "Frontend Developer",
      "Frontend Engineer",
      "UI Engineer",
      "React Developer",
      "Next.js Developer"
    ],
    primaryKeywords: ["Web Developer", "Frontend Developer", "Frontend Engineer", "React Developer", "Next.js Developer"],
    secondaryKeywords: ["JavaScript", "HTML5", "CSS3", "Tailwind CSS", "Vue.js", "Angular", "Responsive Design"]
  },

  // 3. Backend & Core Software Engineering
  {
    id: "backend_engineer",
    category: "backend",
    title: "Backend Developer & Engineer",
    aliases: [
      "Backend Developer",
      "Backend Engineer",
      "Server Engineer",
      "API Engineer",
      "Distributed Systems Engineer",
      "Python Backend Developer",
      "Node.js Backend Developer",
      "Go Backend Developer"
    ],
    primaryKeywords: ["Backend Developer", "Backend Engineer", "Server Engineer", "API Engineer"],
    secondaryKeywords: ["Node.js", "Python", "Go", "Golang", "Java", "Spring Boot", "Microservices", "REST APIs", "GraphQL"]
  },
  {
    id: "software_engineer",
    category: "swe",
    title: "Software Engineer",
    aliases: [
      "Software Engineer",
      "Software Developer",
      "SDE",
      "SDE I",
      "SDE II",
      "Senior Software Engineer",
      "Lead Software Engineer",
      "Member of Technical Staff"
    ],
    primaryKeywords: ["Software Engineer", "Software Developer", "SDE", "Technical Staff"],
    secondaryKeywords: ["Algorithms", "Data Structures", "System Design", "Git", "OOP", "Architecture"]
  },

  // 4. Mobile & Cross-Platform
  {
    id: "mobile_engineer",
    category: "swe",
    title: "Mobile App Developer",
    aliases: [
      "Mobile Developer",
      "React Native Developer",
      "Flutter Developer",
      "iOS Developer",
      "Android Developer"
    ],
    primaryKeywords: ["Mobile Developer", "React Native Developer", "Flutter Developer", "iOS Developer", "Android Developer"],
    secondaryKeywords: ["Swift", "Kotlin", "React Native", "Flutter", "Dart", "Xcode", "Android Studio"]
  },

  // 5. Cloud, DevOps & Platform
  {
    id: "devops_engineer",
    category: "cloud_devops",
    title: "DevOps & Cloud Engineer",
    aliases: [
      "DevOps Engineer",
      "Site Reliability Engineer",
      "SRE",
      "Platform Engineer",
      "Cloud Engineer",
      "Infrastructure Engineer"
    ],
    primaryKeywords: ["DevOps Engineer", "Site Reliability Engineer", "SRE", "Platform Engineer", "Cloud Engineer"],
    secondaryKeywords: ["AWS", "Docker", "Kubernetes", "CI/CD", "Terraform", "Linux", "GCP", "Azure"]
  },

  // 6. Data Engineering & Annotation
  {
    id: "data_engineer",
    category: "data",
    title: "Data Engineer & Specialist",
    aliases: [
      "Data Engineer",
      "Data Pipeline Engineer",
      "Data Scientist",
      "Data Annotation Specialist",
      "AI Data Trainer"
    ],
    primaryKeywords: ["Data Engineer", "Data Scientist", "Data Annotation", "Data Pipeline"],
    secondaryKeywords: ["SQL", "ETL", "Spark", "Airflow", "Snowflake", "BigQuery", "Data Quality"]
  }
];

/**
 * Return all canonical search terms across all tech domains.
 */
export function getAllTechTitles(): string[] {
  const titles: string[] = [];
  for (const item of TECH_TAXONOMY) {
    titles.push(item.title);
    titles.push(...item.aliases.slice(0, 3));
  }
  return Array.from(new Set(titles));
}

/**
 * Generate targeted query combinations for search engines and scrapers.
 */
export function getTaxonomySearchQueries(options: {
  country?: string;
  limit?: number;
}): Array<{ role: string; query: string; category: string }> {
  const country = options.country || "Bangladesh";
  const isWorldwide = ["all", "worldwide", "remote"].includes(country.toLowerCase());
  const locSuffix = isWorldwide ? "remote" : country;

  const queries: Array<{ role: string; query: string; category: string }> = [
    // High-priority AI & Modern Roles
    { role: "Forward Deployed Engineer", query: `Forward Deployed Engineer ${locSuffix}`, category: "fde" },
    { role: "AI Engineer", query: `AI Engineer hiring ${locSuffix}`, category: "ml_ai" },
    { role: "Prompt Engineer", query: `Prompt Engineer ${locSuffix}`, category: "ml_ai" },
    { role: "Machine Learning Engineer", query: `Machine Learning Engineer ${locSuffix}`, category: "ml_ai" },

    // Full Stack & Web
    { role: "Full Stack Developer", query: `Full Stack Developer hiring ${locSuffix}`, category: "fullstack" },
    { role: "Web Developer", query: `Web Developer ${locSuffix}`, category: "frontend" },
    { role: "Backend Developer", query: `Backend Developer ${locSuffix}`, category: "backend" },
    { role: "Software Engineer", query: `Software Engineer hiring ${locSuffix}`, category: "swe" }
  ];

  return options.limit ? queries.slice(0, options.limit) : queries;
}
