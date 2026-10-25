import { EmploymentType, RemoteType, SeniorityLevel } from "./job";
export type { SeniorityLevel };

export interface UserSkill {
  id: string;
  name: string;
  confidence: number; // 1 - 10
  category?: string;
  sortOrder: number;
}

export interface UserEducation {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  startYear?: string;
  endYear?: string;
  grade?: string;
  description?: string;
}

export interface UserQualification {
  id: string;
  title: string;
  issuer: string;
  issueYear?: string;
  credentialUrl?: string;
}

export interface UserLanguage {
  id: string;
  language: string;
  proficiency: "Native / Bilingual" | "Fluent / Professional" | "Conversational" | "Basic";
}

export interface ExtractedResumeSnapshot {
  name?: string;
  title?: string;
  email?: string;
  currentLocation?: string;
  yearsOfExperience?: number;
  seniorityLevel?: SeniorityLevel;
  skills?: string[];
  summary?: string;
}

export interface UserResume {
  id: string;
  label: string; // e.g. "Full Stack Developer Resume"
  targetTitle?: string; // Targeted title e.g. "Full Stack Engineer"
  fileName: string;
  fileSize: number;
  uploadedAt: string;
  extractedText: string;
  pageCount?: number;
  isActive: boolean; // Currently active resume for primary AI matching
  extractedData?: ExtractedResumeSnapshot;
}

export interface UserProfile {
  id: string;
  name: string;
  title: string;
  email: string;
  bio?: string;
  yearsOfExperience: number;
  seniorityLevel: SeniorityLevel;
  currentLocation: string;
  preferredCountries: string[];
  remotePreference: RemoteType;
  expectedSalaryMin?: number;
  expectedSalaryMax?: number;
  salaryCurrency: string;
  employmentTypes: EmploymentType[];
  preferredTitles: string[];
  preferredIndustries: string[];
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  languages: string[];
  languagesList?: UserLanguage[];
  education?: UserEducation[];
  qualifications?: UserQualification[];
  resume?: UserResume | null;
  resumes?: UserResume[]; // Multi-resume support (up to 5 resumes)
  activeResumeId?: string; // ID of the currently active resume
  noticePeriod?: string;
  skills: UserSkill[];
  updatedAt: string;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: "user-default",
  name: "Developer Candidate",
  title: "Full Stack Engineer",
  email: "developer@example.com",
  bio: "Software engineer building scalable web applications with React, Next.js, Node.js, and TypeScript.",
  yearsOfExperience: 2,
  seniorityLevel: "junior",
  currentLocation: "Dhaka, Bangladesh",
  preferredCountries: ["Bangladesh", "Remote / Worldwide", "United States", "Germany", "United Kingdom", "Canada"],
  remotePreference: "remote",
  expectedSalaryMin: 60000,
  expectedSalaryMax: 120000,
  salaryCurrency: "USD",
  employmentTypes: ["full-time", "contract"],
  preferredTitles: [
    "Frontend Developer",
    "React Developer",
    "Next.js Developer",
    "Full Stack Engineer",
    "Software Engineer"
  ],
  preferredIndustries: ["SaaS", "AI / Web", "Fintech", "Developer Tools"],
  languages: ["English", "Bengali"],
  languagesList: [
    { id: "lang-1", language: "English", proficiency: "Fluent / Professional" },
    { id: "lang-2", language: "Bengali", proficiency: "Native / Bilingual" }
  ],
  education: [
    {
      id: "edu-1",
      degree: "B.Sc. in Computer Science & Engineering",
      institution: "Leading University",
      fieldOfStudy: "Software Engineering & Computer Science",
      startYear: "2020",
      endYear: "2024",
      grade: "3.75 / 4.00",
      description: "Focused on Data Structures, Algorithms, Web Engineering, and Distributed Systems."
    }
  ],
  qualifications: [
    {
      id: "qual-1",
      title: "Meta Certified Front-End Developer",
      issuer: "Meta / Coursera",
      issueYear: "2023"
    }
  ],
  resume: null,
  resumes: [],
  activeResumeId: undefined,
  noticePeriod: "Immediate / 2 weeks",
  skills: [
    { id: "sk-1", name: "React.js", confidence: 9, category: "Frontend", sortOrder: 1 },
    { id: "sk-2", name: "Next.js", confidence: 8, category: "Frontend", sortOrder: 2 },
    { id: "sk-3", name: "Node.js", confidence: 8, category: "Backend", sortOrder: 3 },
    { id: "sk-4", name: "TypeScript", confidence: 8, category: "Language", sortOrder: 4 },
    { id: "sk-5", name: "MongoDB", confidence: 7, category: "Database", sortOrder: 5 },
    { id: "sk-6", name: "PostgreSQL", confidence: 6, category: "Database", sortOrder: 6 },
    { id: "sk-7", name: "React Native", confidence: 6, category: "Mobile", sortOrder: 7 },
    { id: "sk-8", name: "Tailwind CSS", confidence: 9, category: "Frontend", sortOrder: 8 }
  ],
  updatedAt: new Date().toISOString()
};
