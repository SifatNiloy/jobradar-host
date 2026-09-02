export type RemoteType = "remote" | "hybrid" | "onsite" | "any";
export type EmploymentType = "full-time" | "part-time" | "contract" | "freelance" | "internship";
export type SeniorityLevel = "intern" | "junior" | "mid" | "senior" | "lead" | "principal";
export type JobFreshness = "NEW" | "ACTIVE" | "STALE" | "EXPIRED";
export type SavedStatus = "SAVED" | "INTERESTED" | "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED";

export interface Job {
  id: string;
  title: string;
  company: string;
  companyLogo?: string | null;
  location: string;
  country?: string | null;
  remoteType: RemoteType;
  employmentType: EmploymentType;
  seniorityLevel?: SeniorityLevel | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  description: string;
  descriptionHtml?: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  experienceMin?: number | null;
  experienceMax?: number | null;
  postedAt: string;
  discoveredAt: string;
  lastCheckedAt: string;
  status: JobFreshness;
  sourceName: string;
  sourceUrl: string;
  sourceJobId?: string | null;
  allSources?: {
    sourceName: string;
    sourceUrl: string;
    discoveredAt?: string;
  }[];
  match?: JobMatchResult | null;
  savedStatus?: SavedStatus | null;
  savedNotes?: string | null;
}

export interface JobMatchResult {
  overallScore: number;
  skillScore: number;
  experienceScore: number;
  locationScore: number;
  preferenceScore: number;
  seniorityScore: number;
  strongMatches: string[];
  partialMatches: string[];
  missingSkills: string[];
  matchReasons: string[];
  aiExplanation: string;
  computedAt: string;
}

export interface RawDiscoveredJob {
  title: string;
  company: string;
  companyLogo?: string | null;
  location?: string | null;
  country?: string | null;
  remoteType?: RemoteType;
  employmentType?: EmploymentType;
  seniorityLevel?: SeniorityLevel | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryPeriod?: string | null;
  description: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  experienceMin?: number | null;
  experienceMax?: number | null;
  postedAt?: string;
  sourceName: string;
  sourceUrl: string;
  sourceJobId?: string | null;
}

export interface JobFilterParams {
  q?: string;
  country?: string;
  remoteType?: string;
  seniority?: string;
  minMatch?: number;
  dateRange?: string; // "24h" | "3d" | "7d" | "30d" | "all"
  sort?: "newest" | "best_match" | "highest_salary" | "most_relevant";
  page?: number;
  limit?: number;
}
