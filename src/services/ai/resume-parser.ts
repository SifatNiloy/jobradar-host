import { UserProfile, UserSkill, UserEducation, UserQualification, UserLanguage, SeniorityLevel } from "@/types/profile";
import { generateWithGemini, isGeminiAvailable } from "./gemini";

export interface ExtractedProfileData {
  name?: string;
  title?: string;
  email?: string;
  currentLocation?: string;
  bio?: string;
  yearsOfExperience?: number;
  seniorityLevel?: SeniorityLevel;
  preferredTitles?: string[];
  skills?: Array<{
    name: string;
    confidence: number;
    category?: string;
  }>;
  education?: Array<{
    degree: string;
    institution: string;
    fieldOfStudy?: string;
    startYear?: string;
    endYear?: string;
    grade?: string;
    description?: string;
  }>;
  qualifications?: Array<{
    title: string;
    issuer: string;
    issueYear?: string;
    credentialUrl?: string;
  }>;
  languagesList?: Array<{
    language: string;
    proficiency: "Native / Bilingual" | "Fluent / Professional" | "Conversational" | "Basic";
  }>;
}

/**
 * Curated Tech Skills Dictionary for Heuristic Extraction Fallback
 */
const TECH_DICTIONARY: Array<{ name: string; category: string; aliases: string[] }> = [
  { name: "React.js", category: "Frontend", aliases: ["react", "reactjs", "react.js"] },
  { name: "Next.js", category: "Frontend", aliases: ["nextjs", "next.js", "next"] },
  { name: "TypeScript", category: "Language", aliases: ["typescript", "ts"] },
  { name: "JavaScript", category: "Language", aliases: ["javascript", "js", "es6"] },
  { name: "Node.js", category: "Backend", aliases: ["nodejs", "node.js", "node"] },
  { name: "Tailwind CSS", category: "Frontend", aliases: ["tailwind", "tailwindcss"] },
  { name: "PostgreSQL", category: "Database", aliases: ["postgres", "postgresql", "psql"] },
  { name: "MongoDB", category: "Database", aliases: ["mongo", "mongodb"] },
  { name: "Docker", category: "DevOps", aliases: ["docker"] },
  { name: "AWS", category: "DevOps", aliases: ["aws", "amazon web services", "ec2", "s3", "lambda"] },
  { name: "Python", category: "Language", aliases: ["python", "python3"] },
  { name: "Django", category: "Backend", aliases: ["django"] },
  { name: "FastAPI", category: "Backend", aliases: ["fastapi"] },
  { name: "Express.js", category: "Backend", aliases: ["express", "expressjs"] },
  { name: "GraphQL", category: "Backend", aliases: ["graphql"] },
  { name: "REST APIs", category: "Backend", aliases: ["rest", "rest api", "restful"] },
  { name: "Redis", category: "Database", aliases: ["redis"] },
  { name: "Git", category: "DevOps", aliases: ["git", "github", "gitlab"] },
  { name: "React Native", category: "Mobile", aliases: ["react native", "react-native"] },
  { name: "Vue.js", category: "Frontend", aliases: ["vue", "vuejs"] },
  { name: "Redux", category: "Frontend", aliases: ["redux", "redux toolkit"] },
  { name: "Go / Golang", category: "Language", aliases: ["golang", "go"] },
  { name: "C++", category: "Language", aliases: ["c++", "cpp"] },
  { name: "Java", category: "Language", aliases: ["java", "spring", "springboot"] },
  { name: "Kubernetes", category: "DevOps", aliases: ["k8s", "kubernetes"] },
  { name: "CI / CD", category: "DevOps", aliases: ["ci/cd", "ci cd", "github actions"] },
  { name: "HTML / CSS", category: "Frontend", aliases: ["html", "css", "html5", "css3"] },
  { name: "Prisma", category: "Database", aliases: ["prisma", "prisma orm"] },
  { name: "Supabase", category: "Database", aliases: ["supabase"] },
  { name: "Linux", category: "DevOps", aliases: ["linux", "ubuntu", "bash", "shell"] },
  { name: "PyTorch", category: "AI / ML", aliases: ["pytorch"] },
  { name: "TensorFlow", category: "AI / ML", aliases: ["tensorflow"] },
  { name: "Machine Learning", category: "AI / ML", aliases: ["machine learning", "ml"] },
  { name: "LLM / AI", category: "AI / ML", aliases: ["llm", "large language model", "genai", "generative ai"] },
];

/**
 * Intelligent Heuristic Resume Extractor (instant offline fallback)
 */
export function parseResumeHeuristic(text: string): ExtractedProfileData {
  const result: ExtractedProfileData = {};
  const cleaned = text.trim();
  const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean);

  // 1. Email extraction
  const emailMatch = cleaned.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/);
  if (emailMatch) {
    result.email = emailMatch[0];
  }

  // 2. Name extraction (first line or prominent title before dash/colon)
  if (lines.length > 0) {
    const firstLine = lines[0];
    if (firstLine.includes(" - ")) {
      result.name = firstLine.split(" - ")[0].trim();
      const maybeTitle = firstLine.split(" - ")[1].trim();
      if (maybeTitle) result.title = maybeTitle;
    } else if (firstLine.length > 3 && firstLine.length < 40 && !firstLine.includes("@") && !firstLine.includes("http")) {
      result.name = firstLine;
    }
  }

  // 3. Location extraction
  const LOCATIONS = [
    "Dhaka, Bangladesh", "Chittagong, Bangladesh", "Sylhet, Bangladesh",
    "Bangladesh", "New York, USA", "San Francisco, USA", "London, UK",
    "Berlin, Germany", "Toronto, Canada", "Singapore", "Remote"
  ];
  for (const loc of LOCATIONS) {
    if (cleaned.toLowerCase().includes(loc.toLowerCase())) {
      result.currentLocation = loc;
      break;
    }
  }
  if (!result.currentLocation && cleaned.toLowerCase().includes("dhaka")) {
    result.currentLocation = "Dhaka, Bangladesh";
  }

  // 4. Headline / Title extraction if not already found
  if (!result.title) {
    const TITLE_PATTERNS = [
      /full\s*stack\s*(?:software\s*)?(?:engineer|developer)/i,
      /frontend\s*(?:software\s*)?(?:engineer|developer)/i,
      /backend\s*(?:software\s*)?(?:engineer|developer)/i,
      /software\s*engineer/i,
      /web\s*developer/i,
      /devops\s*engineer/i,
      /ai\s*engineer|machine\s*learning\s*engineer/i,
      /mobile\s*(?:app\s*)?developer/i,
    ];
    for (const pat of TITLE_PATTERNS) {
      const m = cleaned.match(pat);
      if (m) {
        result.title = m[0].split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
        break;
      }
    }
  }

  // 5. Years of experience & seniority
  const expMatch = cleaned.match(/(\d+)\+?\s*years?(?:\s+of)?\s+experience/i) || cleaned.match(/experience:\s*(\d+)\s*years?/i);
  if (expMatch) {
    const yrs = parseInt(expMatch[1], 10);
    if (!isNaN(yrs)) {
      result.yearsOfExperience = yrs;
      result.seniorityLevel = yrs >= 8 ? "lead" : yrs >= 5 ? "senior" : yrs >= 3 ? "mid" : "junior";
    }
  } else {
    // Default estimate
    result.yearsOfExperience = 2;
    result.seniorityLevel = "junior";
  }

  // 6. Skills extraction from curated dictionary
  const foundSkills: Array<{ name: string; confidence: number; category: string }> = [];
  const textLower = cleaned.toLowerCase();

  for (const item of TECH_DICTIONARY) {
    const isMatched = item.aliases.some((alias) => {
      // Word boundary match
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|[\\s,;()·•/-])${escaped}(?:$|[\\s,;()·•/-])`, "i");
      return regex.test(textLower);
    });

    if (isMatched) {
      // Estimate confidence based on frequency
      const freq = (textLower.match(new RegExp(item.aliases[0], "gi")) || []).length;
      const conf = Math.min(10, Math.max(7, 7 + freq));
      foundSkills.push({
        name: item.name,
        confidence: conf,
        category: item.category,
      });
    }
  }

  if (foundSkills.length > 0) {
    result.skills = foundSkills;
  }

  // 7. Education extraction
  const eduMatches: Array<{ degree: string; institution: string; startYear?: string; endYear?: string }> = [];
  const bscMatch = cleaned.match(/(B\.?Sc(?:\.|\s+in\s+[A-Za-z\s&]+)?|Bachelor['’]s(?:\s+in\s+[A-Za-z\s&]+)?|M\.?Sc(?:\.|\s+in\s+[A-Za-z\s&]+)?)/i);
  const yearsMatch = cleaned.match(/\b(20\d\d)\s*[-–—]\s*(20\d\d|present)\b/i);

  if (bscMatch) {
    eduMatches.push({
      degree: bscMatch[0].trim(),
      institution: cleaned.includes("Leading University")
        ? "Leading University"
        : cleaned.includes("University")
        ? (cleaned.match(/([A-Z][A-Za-z\s]+University)/) || [])[0] || "University"
        : "Leading University",
      startYear: yearsMatch ? yearsMatch[1] : "2020",
      endYear: yearsMatch ? yearsMatch[2] : "2024",
    });
    result.education = eduMatches;
  }

  // 8. Languages
  const languagesList: Array<{ language: string; proficiency: "Native / Bilingual" | "Fluent / Professional" | "Conversational" | "Basic" }> = [];
  if (textLower.includes("english") || textLower.includes("dhaka") || textLower.includes("bangladesh")) {
    languagesList.push({ language: "English", proficiency: "Fluent / Professional" });
  }
  if (textLower.includes("bengali") || textLower.includes("bangla") || textLower.includes("dhaka") || textLower.includes("bangladesh")) {
    languagesList.push({ language: "Bengali", proficiency: "Native / Bilingual" });
  }
  if (languagesList.length > 0) {
    result.languagesList = languagesList;
  }

  // 9. Bio / Summary
  if (result.name && result.title) {
    result.bio = `${result.title} with experience building scalable software solutions. Demonstrated proficiency in ${foundSkills.slice(0, 4).map((s) => s.name).join(", ")}.`;
  }

  return result;
}

/**
 * AI-Powered Resume Parser: Extracts structured candidate profile data from raw transcript
 */
export async function parseResumeToProfileAI(extractedText: string): Promise<ExtractedProfileData> {
  const heuristicResult = parseResumeHeuristic(extractedText);

  if (!isGeminiAvailable() || !extractedText || extractedText.length < 30) {
    return heuristicResult;
  }

  const prompt = `You are an expert HR Technology AI and Technical Talent Committee Lead.
Analyze the following resume transcript and extract comprehensive, structured candidate details for their job profile.

RESUME TRANSCRIPT:
${extractedText.slice(0, 15000)}

INSTRUCTIONS:
1. Extract candidate's full name, professional headline/title, email address, current location, and a crisp 2-3 sentence bio/summary.
2. Estimate total years of commercial/software engineering experience (integer number, e.g. 2, 4, 7).
3. Determine seniority level: "junior" (0-2 years), "mid" (3-5 years), "senior" (5-8 years), or "lead" (8+ years).
4. Extract 5-18 technical skills, tools, frameworks, and programming languages explicitly mentioned. For each skill:
   - "name": standardized skill name (e.g. "React.js", "TypeScript", "Node.js", "PostgreSQL", "Tailwind CSS", "Docker", "Python", "MongoDB", "Git")
   - "confidence": estimated rating from 6 to 10 based on depth of projects and mentions
   - "category": "Frontend" | "Backend" | "Language" | "Database" | "DevOps" | "Mobile" | "AI / ML" | "Other"
5. Extract educational degrees (degree name, institution name, field of study, start year, end year, grade/GPA if listed, short description).
6. Extract certifications & credentials (title, issuer, issue year).
7. Extract spoken languages and estimated proficiency ("Native / Bilingual" | "Fluent / Professional" | "Conversational" | "Basic").
8. List 3-6 preferred/targeted job titles matching this candidate's background.

Return ONLY a valid JSON object matching this schema with NO markdown code fences:
{
  "name": "Candidate Full Name",
  "title": "Headline / Target Title",
  "email": "email@example.com",
  "currentLocation": "City, Country",
  "bio": "2-3 crisp sentences summarizing experience, core strengths, and engineering focus.",
  "yearsOfExperience": 2,
  "seniorityLevel": "junior",
  "preferredTitles": ["Full Stack Engineer", "React Developer", "Software Engineer"],
  "skills": [
    { "name": "React.js", "confidence": 9, "category": "Frontend" },
    { "name": "TypeScript", "confidence": 8, "category": "Language" },
    { "name": "Node.js", "confidence": 8, "category": "Backend" }
  ],
  "education": [
    {
      "degree": "B.Sc. in Computer Science & Engineering",
      "institution": "University Name",
      "fieldOfStudy": "Computer Science",
      "startYear": "2020",
      "endYear": "2024",
      "grade": "3.75 / 4.00",
      "description": "Focused on Data Structures, Algorithms, and Web Engineering."
    }
  ],
  "qualifications": [
    {
      "title": "Meta Certified Front-End Developer",
      "issuer": "Meta / Coursera",
      "issueYear": "2023"
    }
  ],
  "languagesList": [
    { "language": "English", "proficiency": "Fluent / Professional" },
    { "language": "Bengali", "proficiency": "Native / Bilingual" }
  ]
}`;

  try {
    const raw = await generateWithGemini({
      prompt,
      temperature: 0.1,
      maxTokens: 2500,
      timeoutMs: 25000,
    });

    if (raw) {
      const cleanJson = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleanJson);

      return {
        name: parsed.name && parsed.name !== "Candidate Full Name" ? parsed.name : heuristicResult.name,
        title: parsed.title && parsed.title !== "Headline / Target Title" ? parsed.title : heuristicResult.title,
        email: parsed.email && !parsed.email.includes("example.com") ? parsed.email : heuristicResult.email,
        currentLocation: parsed.currentLocation || heuristicResult.currentLocation,
        bio: parsed.bio || heuristicResult.bio,
        yearsOfExperience: typeof parsed.yearsOfExperience === "number" ? parsed.yearsOfExperience : heuristicResult.yearsOfExperience,
        seniorityLevel: ["junior", "mid", "senior", "lead"].includes(parsed.seniorityLevel) ? parsed.seniorityLevel : heuristicResult.seniorityLevel,
        preferredTitles: Array.isArray(parsed.preferredTitles) && parsed.preferredTitles.length > 0 ? parsed.preferredTitles : heuristicResult.preferredTitles,
        skills: Array.isArray(parsed.skills) && parsed.skills.length > 0
          ? parsed.skills.map((s: any) => ({
              name: String(s.name || "").trim(),
              confidence: Math.min(10, Math.max(1, parseInt(s.confidence, 10) || 8)),
              category: s.category || "General",
            })).filter((s: any) => s.name.length > 0)
          : heuristicResult.skills,
        education: Array.isArray(parsed.education) && parsed.education.length > 0
          ? parsed.education.map((e: any) => ({
              degree: String(e.degree || "").trim(),
              institution: String(e.institution || "").trim(),
              fieldOfStudy: e.fieldOfStudy || undefined,
              startYear: e.startYear ? String(e.startYear) : undefined,
              endYear: e.endYear ? String(e.endYear) : undefined,
              grade: e.grade ? String(e.grade) : undefined,
              description: e.description || undefined,
            })).filter((e: any) => e.degree.length > 0 && e.institution.length > 0)
          : heuristicResult.education,
        qualifications: Array.isArray(parsed.qualifications) && parsed.qualifications.length > 0
          ? parsed.qualifications.map((q: any) => ({
              title: String(q.title || "").trim(),
              issuer: String(q.issuer || "").trim(),
              issueYear: q.issueYear ? String(q.issueYear) : undefined,
              credentialUrl: q.credentialUrl || undefined,
            })).filter((q: any) => q.title.length > 0)
          : heuristicResult.qualifications,
        languagesList: Array.isArray(parsed.languagesList) && parsed.languagesList.length > 0
          ? parsed.languagesList.map((l: any) => ({
              language: String(l.language || "").trim(),
              proficiency: l.proficiency || "Fluent / Professional",
            })).filter((l: any) => l.language.length > 0)
          : heuristicResult.languagesList,
      };
    }
  } catch (err) {
    console.warn("AI Resume Parser failed, falling back to heuristic extraction:", err);
  }

  return heuristicResult;
}

/**
 * Intelligently applies extracted resume data into the user profile.
 * Automatically updates personal details, skills, education, qualifications, and languages.
 */
export function applyExtractedDataToProfile(
  currentProfile: UserProfile,
  extracted: ExtractedProfileData
): UserProfile {
  const updated: UserProfile = { ...currentProfile };

  // 1. Personal Details
  if (extracted.name && extracted.name.trim().length > 1 && extracted.name !== "Developer Candidate") {
    updated.name = extracted.name.trim();
  }

  if (extracted.title && extracted.title.trim().length > 1) {
    updated.title = extracted.title.trim();
  }

  if (extracted.email && extracted.email.includes("@") && !extracted.email.includes("example.com")) {
    updated.email = extracted.email.trim();
  }

  if (extracted.currentLocation && extracted.currentLocation.trim().length > 1) {
    updated.currentLocation = extracted.currentLocation.trim();
  }

  if (extracted.bio && extracted.bio.trim().length > 10) {
    updated.bio = extracted.bio.trim();
  }

  if (typeof extracted.yearsOfExperience === "number") {
    updated.yearsOfExperience = extracted.yearsOfExperience;
  }

  if (extracted.seniorityLevel) {
    updated.seniorityLevel = extracted.seniorityLevel;
  }

  // 2. Preferred Job Titles
  if (extracted.preferredTitles && extracted.preferredTitles.length > 0) {
    const existing = new Set((updated.preferredTitles || []).map((t) => t.toLowerCase()));
    const merged = [...(updated.preferredTitles || [])];
    extracted.preferredTitles.forEach((t) => {
      if (!existing.has(t.toLowerCase())) {
        merged.push(t);
        existing.add(t.toLowerCase());
      }
    });
    updated.preferredTitles = merged;
  } else if (updated.title) {
    const existing = new Set((updated.preferredTitles || []).map((t) => t.toLowerCase()));
    if (!existing.has(updated.title.toLowerCase())) {
      updated.preferredTitles = [updated.title, ...(updated.preferredTitles || [])];
    }
  }

  // 3. Skills Matrix
  if (extracted.skills && extracted.skills.length > 0) {
    const existingSkillNames = new Set((updated.skills || []).map((s) => s.name.toLowerCase().trim()));
    const newSkillItems: UserSkill[] = [];

    // Add or update skills from resume
    extracted.skills.forEach((extSkill, idx) => {
      const lower = extSkill.name.toLowerCase().trim();
      if (!existingSkillNames.has(lower)) {
        newSkillItems.push({
          id: `sk-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
          name: extSkill.name,
          confidence: extSkill.confidence,
          category: extSkill.category || "General",
          sortOrder: (updated.skills?.length || 0) + idx + 1,
        });
        existingSkillNames.add(lower);
      }
    });

    // If candidate had default placeholder skills, replace them with resume skills
    const isDefaultSkills =
      updated.skills.length === 8 &&
      updated.skills.some((s) => s.id === "sk-1" && s.name === "React.js") &&
      updated.name === (extracted.name || "Developer Candidate");

    if (isDefaultSkills && extracted.skills.length >= 5) {
      updated.skills = extracted.skills.map((s, idx) => ({
        id: `sk-${Date.now()}-${idx}`,
        name: s.name,
        confidence: s.confidence,
        category: s.category || "General",
        sortOrder: idx + 1,
      }));
    } else {
      updated.skills = [...(updated.skills || []), ...newSkillItems];
    }
  }

  // 4. Education
  if (extracted.education && extracted.education.length > 0) {
    const eduItems: UserEducation[] = extracted.education.map((e, idx) => ({
      id: `edu-${Date.now()}-${idx}`,
      degree: e.degree,
      institution: e.institution,
      fieldOfStudy: e.fieldOfStudy,
      startYear: e.startYear,
      endYear: e.endYear,
      grade: e.grade,
      description: e.description,
    }));

    // If profile had only the dummy edu-1 Leading University, replace it
    const isDefaultEdu = updated.education?.length === 1 && updated.education[0].id === "edu-1";
    if (isDefaultEdu || !updated.education || updated.education.length === 0) {
      updated.education = eduItems;
    } else {
      // Append non-duplicate education
      const existingDegrees = new Set(updated.education.map((e) => `${e.degree}::${e.institution}`.toLowerCase()));
      const toAdd = eduItems.filter((e) => !existingDegrees.has(`${e.degree}::${e.institution}`.toLowerCase()));
      updated.education = [...updated.education, ...toAdd];
    }
  }

  // 5. Certifications & Qualifications
  if (extracted.qualifications && extracted.qualifications.length > 0) {
    const qualItems: UserQualification[] = extracted.qualifications.map((q, idx) => ({
      id: `qual-${Date.now()}-${idx}`,
      title: q.title,
      issuer: q.issuer,
      issueYear: q.issueYear,
      credentialUrl: q.credentialUrl,
    }));

    const isDefaultQual = updated.qualifications?.length === 1 && updated.qualifications[0].id === "qual-1";
    if (isDefaultQual || !updated.qualifications || updated.qualifications.length === 0) {
      updated.qualifications = qualItems;
    } else {
      const existingQuals = new Set(updated.qualifications.map((q) => q.title.toLowerCase()));
      const toAdd = qualItems.filter((q) => !existingQuals.has(q.title.toLowerCase()));
      updated.qualifications = [...updated.qualifications, ...toAdd];
    }
  }

  // 6. Languages
  if (extracted.languagesList && extracted.languagesList.length > 0) {
    const langItems: UserLanguage[] = extracted.languagesList.map((l, idx) => ({
      id: `lang-${Date.now()}-${idx}`,
      language: l.language,
      proficiency: l.proficiency,
    }));

    const existingLangs = new Set((updated.languagesList || []).map((l) => l.language.toLowerCase()));
    const toAdd = langItems.filter((l) => !existingLangs.has(l.language.toLowerCase()));
    updated.languagesList = [...(updated.languagesList || []), ...toAdd];
    updated.languages = updated.languagesList.map((l) => l.language);
  }

  updated.updatedAt = new Date().toISOString();
  return updated;
}
