export type RemoteType = "remote" | "hybrid" | "onsite" | "any";
export type EmploymentType = "full-time" | "part-time" | "contract" | "freelance" | "internship";
export type SeniorityLevel = "intern" | "junior" | "mid" | "senior" | "lead" | "principal";
export type JobFreshness = "NEW" | "ACTIVE" | "STALE" | "EXPIRED" | "CLOSED";
export type SavedStatus = "SAVED" | "INTERESTED" | "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED";
export type EligibilityStatus = "ELIGIBLE" | "STRETCH" | "GAP";
export type RoleCategory =
  | "all"
  | "my_skills"
  | "software_engineering"
  | "ai_engineering"
  | "data_engineering"
  | "machine_learning"
  | "devops"
  | "annotation"
  | "mern"
  | "swe"
  | "ml_ai"
  | "python"
  | "data_annotation"
  | "internship";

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
  postedAt?: string | null;
  /** Application deadline (YYYY-MM-DD) when the source publishes one. */
  deadline?: string | null;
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
  eligibilityStatus?: EligibilityStatus;
  eligibilityVerdict?: string;
  executiveSummary?: string[];
  applicationTips?: string[];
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
  deadline?: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceJobId?: string | null;
}

export type JobSort = "newest" | "best_match" | "highest_salary";
export type JobDateRange = "all" | "24h" | "3d" | "7d" | "30d";

/** Query accepted by GET /api/jobs. Every field is optional; the server applies defaults. */
export interface JobQueryParams {
  q?: string;
  category?: RoleCategory | string;
  /** "all", or a comma-separated list such as "bangladesh,worldwide,germany" */
  countries?: string;
  remoteType?: string;
  seniority?: string;
  source?: string;
  minMatch?: number;
  dateRange?: JobDateRange;
  sort?: JobSort;
  resumeId?: string;
  page?: number;
  pageSize?: number;
}

/** Slim job shape returned by list endpoints. The full description is fetched on demand. */
export type JobListItem = Omit<Job, "description" | "descriptionHtml" | "allSources"> & {
  snippet: string;
  sourceCount: number;
};

export interface FacetCount {
  value: string;
  count: number;
}

export interface JobFacets {
  remoteType: FacetCount[];
  seniority: FacetCount[];
  source: FacetCount[];
  dateRange: FacetCount[];
}

export interface JobListResponse {
  items: JobListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** Active jobs in the database before any filter is applied. */
  allTotal: number;
  facets: JobFacets;
  lastDiscoveredAt: string | null;
}
