export type DirectJobCategory =
  | "all"
  | "it_software"
  | "banking_finance"
  | "teaching_academic"
  | "communication_pr"
  | "research_science"
  | "corporate_ops";

export type DirectSourceType =
  | "facebook_group"
  | "facebook_page"
  | "linkedin_post"
  | "direct_portal";

export type TeachingMedium =
  | "all"
  | "bangla_medium"
  | "english_medium"
  | "english_version"
  | "general";

export type TeachingLevel =
  | "all"
  | "school"
  | "college"
  | "university"
  | "edtech";

export interface DirectJob {
  id: string;
  title: string;
  company: string;
  category: DirectJobCategory;
  categoryLabel: string;
  sourceType: DirectSourceType;
  sourceName: string; // e.g. "Facebook Group (161616437580654)", "LinkedIn Direct Hiring", "Notre Dame College", "Scholastica"
  sourceUrl: string; // Direct canonical URL to the post or notice
  postSnippet: string; // Raw text or snippet of post
  howToApply: string; // "Send CV to hr@... with subject ...", "Apply via Google Form: ...", "DM recruiter"
  contactEmail?: string;
  contactPhone?: string;
  googleFormUrl?: string;
  location: string; // e.g. "Dhaka (Motijheel)", "Dhaka (Uttara)", "Chattogram", "Remote (BD)"
  postedDate: string; // YYYY-MM-DD
  postedAgo: string; // "4 hours ago", "1 day ago", "2 days ago", etc.
  postedDaysAgo: number; // 0, 1, 2, 3, 4, 5 (Strictly max 5 days)
  deadline?: string;
  salaryOrPay?: string; // e.g. "Tk. 50,000 - 80,000", "Negotiable", "As per Institution Scale"
  experienceRequired?: string; // e.g. "0-2 years (Freshers / Juniors welcome)"
  educationRequired?: string; // e.g. "B.Sc. / M.Sc. in CSE, Physics, or related STEM / Business"
  suitabilityScore: number; // 0 - 100%
  suitabilityReason: string; // Explains why it fits user's profile
  tags: string[];
  isVerified: boolean;
  featured?: boolean;

  // Dedicated teaching & academic metadata
  teachingMedium?: "bangla_medium" | "english_medium" | "english_version" | "general";
  teachingLevel?: "school" | "college" | "university" | "edtech";
  subject?: string; // e.g. "Physics", "ICT / Computer Science", "Mathematics", "Science"
}

export interface DirectJobFilterOptions {
  category?: DirectJobCategory;
  sourceType?: "all" | DirectSourceType;
  teachingMedium?: TeachingMedium;
  teachingLevel?: TeachingLevel;
  maxDaysAgo?: number; // 1, 3, 5
  searchQuery?: string;
  minSuitability?: number;
  sort?: "newest" | "suitability" | "salary";
}

// Backward compatibility aliases
export type AggressiveJob = DirectJob;
export type AggressiveJobCategory = DirectJobCategory;
export type AggressiveSourceType = DirectSourceType;
export type AggressiveJobFilterOptions = DirectJobFilterOptions;

