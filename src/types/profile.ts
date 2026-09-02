import { EmploymentType, RemoteType, SeniorityLevel } from "./job";

export interface UserSkill {
  id: string;
  name: string;
  confidence: number; // 1 - 10
  category?: string;
  sortOrder: number;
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
  yearsOfExperience: 3,
  seniorityLevel: "mid",
  currentLocation: "Bangladesh",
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
