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
  let location = raw.location || "Remote / Worldwide";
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
    } else if (locLower.includes("remote") || locLower.includes("worldwide") || locLower.includes("anywhere")) {
      country = "Remote";
    } else {
      country = "USA";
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

  // Ensure default skills if empty
  if (requiredSkills.length === 0) {
    if (title.toLowerCase().includes("react")) requiredSkills.push("React.js", "TypeScript");
    if (title.toLowerCase().includes("node") || title.toLowerCase().includes("backend")) requiredSkills.push("Node.js", "PostgreSQL");
    if (title.toLowerCase().includes("full") || title.toLowerCase().includes("fullstack")) requiredSkills.push("React.js", "Node.js", "TypeScript");
    if (requiredSkills.length === 0) requiredSkills.push("TypeScript", "React.js", "Node.js");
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
    seniorityLevel: raw.seniorityLevel || "mid",
    salaryMin: raw.salaryMin || null,
    salaryMax: raw.salaryMax || null,
    salaryCurrency: raw.salaryCurrency || (raw.salaryMin ? "USD" : null),
    salaryPeriod: raw.salaryPeriod || (raw.salaryMin ? "yearly" : null),
    description: raw.description || `${title} at ${company}. Great opportunity to work on modern software architectures.`,
    requiredSkills,
    preferredSkills,
    experienceMin: raw.experienceMin || null,
    experienceMax: raw.experienceMax || null,
    postedAt: raw.postedAt || now,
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
