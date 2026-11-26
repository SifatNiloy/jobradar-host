import { Job, RawDiscoveredJob, JobFreshness } from "@/types/job";

export function normalizeDiscoveredJob(raw: RawDiscoveredJob): Job {
  const now = new Date().toISOString();
  const id = "job-" + Math.random().toString(36).substring(2, 9) + Date.now().toString(36).substring(4);

  // Clean company
  const company = (raw.company || "Tech Enterprise").trim();
  
  // Clean title
  let title = (raw.title || "Software Engineer").trim();
  title = title.replace(/\s+/g, " ");

  // Normalization for location & country
  const location = raw.location || "Remote / Worldwide";
  const locLower = location.toLowerCase();

  let country = raw.country;
  if (!country) {
    if (locLower.includes("bangladesh") || locLower.includes("dhaka") || locLower.includes("chittagong")) {
      country = "Bangladesh";
    } else if (locLower.includes("germany") || locLower.includes("berlin") || locLower.includes("munich")) {
      country = "Germany";
    } else if (locLower.includes("uk") || locLower.includes("united kingdom") || locLower.includes("london")) {
      country = "United Kingdom";
    } else if (locLower.includes("canada") || locLower.includes("toronto") || locLower.includes("vancouver")) {
      country = "Canada";
    } else if (locLower.includes("india") || locLower.includes("bangalore") || locLower.includes("delhi")) {
      country = "India";
    } else if (locLower.includes("singapore")) {
      country = "Singapore";
    } else if (locLower.includes("remote") || locLower.includes("worldwide") || locLower.includes("anywhere") || locLower.includes("global")) {
      country = "Remote";
    } else if (locLower.includes("us") || locLower.includes("united states") || locLower.includes("new york") || locLower.includes("san francisco")) {
      country = "USA";
    } else {
      country = "Worldwide / Remote";
    }
  }

  // Standardize skills
  const cleanSkillList = (list?: string[]) => {
    if (!list || !Array.isArray(list)) return [];
    const set = new Set<string>();
    for (const s of list) {
      if (typeof s === "string" && s.trim().length > 1) {
        let clean = s.trim();
        if (clean.toLowerCase() === "react" || clean.toLowerCase() === "reactjs") clean = "React.js";
        if (clean.toLowerCase() === "nextjs" || clean.toLowerCase() === "next") clean = "Next.js";
        if (clean.toLowerCase() === "nodejs" || clean.toLowerCase() === "node") clean = "Node.js";
        if (clean.toLowerCase() === "typescript" || clean.toLowerCase() === "ts") clean = "TypeScript";
        if (clean.toLowerCase() === "javascript" || clean.toLowerCase() === "js") clean = "JavaScript";
        if (clean.toLowerCase() === "postgres" || clean.toLowerCase() === "postgresql") clean = "PostgreSQL";
        if (clean.toLowerCase() === "tailwind" || clean.toLowerCase() === "tailwindcss") clean = "Tailwind CSS";
        if (clean.toLowerCase() === "aws") clean = "AWS";
        if (clean.toLowerCase() === "docker") clean = "Docker";
        if (clean.toLowerCase() === "graphql") clean = "GraphQL";
        if (clean.toLowerCase() === "mongodb" || clean.toLowerCase() === "mongo") clean = "MongoDB";
        if (clean.toLowerCase() === "python") clean = "Python";
        set.add(clean);
      }
    }
    return Array.from(set);
  };

  const requiredSkills = cleanSkillList(raw.requiredSkills);
  const preferredSkills = cleanSkillList(raw.preferredSkills);

  // Extract genuine skills from title and description if requiredSkills is empty
  const NON_TECH_TITLES = [
    "learning & development", "human resources", "hr ", "recruiter", "talent acquisition",
    "accountant", "accounting", "sales executive", "marketing specialist", "office assistant",
    "administrative", "customer support", "customer service"
  ];
  const isNonTech = NON_TECH_TITLES.some((nt) => title.toLowerCase().includes(nt));

  if (requiredSkills.length === 0 && !isNonTech) {
    const textToCheck = `${title} ${raw.description || ""}`.toLowerCase();
    const keywordMap: Array<[string, string]> = [
      ["react", "React.js"],
      ["next.js", "Next.js"],
      ["nextjs", "Next.js"],
      ["node", "Node.js"],
      ["typescript", "TypeScript"],
      ["javascript", "JavaScript"],
      ["php", "PHP"],
      ["laravel", "Laravel"],
      ["forward deployed", "Forward Deployed Systems"],
      ["ai engineer", "AI Engineering"],
      ["prompt engineer", "Prompt Engineering"],
      ["llm", "LLMs"],
      ["nlp", "NLP"],
      ["computer vision", "Computer Vision"],
      ["python", "Python"],
      ["django", "Django"],
      ["fastapi", "FastAPI"],
      ["golang", "Go"],
      ["go", "Go"],
      ["machine learning", "Machine Learning"],
      ["deep learning", "Deep Learning"],
      ["pytorch", "PyTorch"],
      ["tensorflow", "TensorFlow"],
      ["data science", "Data Science"],
      ["data annotation", "Data Annotation"],
      ["data entry", "Data Entry"],
      ["vue", "Vue.js"],
      ["angular", "Angular"],
      ["flutter", "Flutter"],
      ["react native", "React Native"],
      ["devops", "DevOps"],
      ["kubernetes", "Kubernetes"],
      ["aws", "AWS"],
      ["docker", "Docker"],
      ["postgres", "PostgreSQL"],
      ["mongodb", "MongoDB"],
      ["tailwind", "Tailwind CSS"],
      ["graphql", "GraphQL"],
      ["rest api", "REST APIs"],
      ["sql", "SQL"],
      ["git", "Git"],
      ["figma", "Figma"]
    ];

    for (const [kw, normalizedName] of keywordMap) {
      if (textToCheck.includes(kw) && !requiredSkills.includes(normalizedName)) {
        requiredSkills.push(normalizedName);
        if (requiredSkills.length >= 6) break;
      }
    }

    if (requiredSkills.length === 0) {
      if (title.toLowerCase().includes("annotation") || title.toLowerCase().includes("data")) {
        requiredSkills.push("Data Annotation", "Data Entry");
      }
    }
  }

  // Infer seniority and experience requirements from title and description
  const fullTextLower = `${title} ${raw.description || ""}`.toLowerCase();
  let seniorityLevel = raw.seniorityLevel || "mid";
  let experienceMin = raw.experienceMin ?? null;
  let experienceMax = raw.experienceMax ?? null;

  // Extract explicit numeric experience from description (e.g. "4-8 years", "5+ years", "at least 3 years").
  // Structured experience supplied by the source wins. The "minimum / at least" form must mention
  // experience, otherwise age limits such as "at least 22 years old" were read as 22 years of experience.
  const expRangeMatch = fullTextLower.match(/(?:experience|exp)[\s:]*(\d+)\s*(?:-|to)\s*(\d+)\s*(?:\+)?\s*years?/);
  const expPlusMatch = fullTextLower.match(/(?:experience|exp)[\s:]*(\d+)\s*\+\s*years?/);
  const expMinMatch = fullTextLower.match(/(?:minimum|at least)[\s:]*(\d+)\s*\+?\s*years?(?:\s+of)?(?:\s+[a-z/&-]+){0,3}\s+(?:experience|exp)\b/);
  const generalExpMatch = fullTextLower.match(/(\d+)\s*(?:-|to)\s*(\d+)\s*years?\s*(?:of\s*)?experience/);

  if (experienceMin === null) {
    if (expRangeMatch) {
      experienceMin = Number(expRangeMatch[1]);
      experienceMax = Number(expRangeMatch[2]);
    } else if (generalExpMatch) {
      experienceMin = Number(generalExpMatch[1]);
      experienceMax = Number(generalExpMatch[2]);
    } else if (expPlusMatch) {
      experienceMin = Number(expPlusMatch[1]);
    } else if (expMinMatch) {
      experienceMin = Number(expMinMatch[1]);
    }
  }

  // Infer seniorityLevel and fallback experienceMin from title
  const titleLower = title.toLowerCase();
  if (
    titleLower.includes("lead") ||
    titleLower.includes("principal") ||
    titleLower.includes("staff") ||
    titleLower.includes("architect") ||
    titleLower.includes("director") ||
    titleLower.includes("head of")
  ) {
    seniorityLevel = "senior";
    if (experienceMin === null) experienceMin = 6;
  } else if (
    titleLower.includes("senior") ||
    titleLower.includes("sr.") ||
    titleLower.includes("sr ")
  ) {
    seniorityLevel = "senior";
    if (experienceMin === null) experienceMin = 4;
  } else if (
    titleLower.includes("junior") ||
    titleLower.includes("jr.") ||
    titleLower.includes("entry") ||
    titleLower.includes("associate") ||
    titleLower.includes("intern") ||
    titleLower.includes("trainee") ||
    titleLower.includes("fresher")
  ) {
    seniorityLevel = "junior";
    if (experienceMin === null) experienceMin = 0;
  } else if (experienceMin === null) {
    experienceMin = 2;
  }

  return {
    id,
    title,
    company,
    companyLogo: raw.companyLogo || null,
    location,
    country,
    remoteType: raw.remoteType || "remote",
    employmentType: raw.employmentType || "full-time",
    seniorityLevel,
    salaryMin: raw.salaryMin || null,
    salaryMax: raw.salaryMax || null,
    salaryCurrency: raw.salaryCurrency || (raw.salaryMin ? "USD" : null),
    salaryPeriod: raw.salaryPeriod || (raw.salaryMin ? "yearly" : null),
    description: raw.description || `${title} at ${company}. Great opportunity to work on modern software architectures.`,
    requiredSkills,
    preferredSkills,
    experienceMin,
    experienceMax,
    postedAt: raw.postedAt || null,
    deadline: raw.deadline || null,
    discoveredAt: now,
    lastCheckedAt: now,
    status: "NEW" as JobFreshness,
    sourceName: raw.sourceName || "Web Aggregator",
    sourceUrl: raw.sourceUrl || "https://jobradar.local",
    sourceJobId: raw.sourceJobId || id,
    allSources: [
      {
        sourceName: raw.sourceName || "Web Aggregator",
        sourceUrl: raw.sourceUrl || "https://jobradar.local",
        discoveredAt: now
      }
    ]
  };
}
