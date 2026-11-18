export type BdJobSector = "govt" | "govt_bank" | "private_bank" | "autonomous";

export type BdOrganizationType =
  | "Ministry"
  | "Department"
  | "Directorate"
  | "Govt Bank"
  | "Private Bank"
  | "Autonomous"
  | "Commission"
  | "Armed Forces / Police"
  | "Education Board / University";

export interface BdGovtJob {
  id: string;
  title: string; // e.g. "Officer (General)" or "Assistant Director" or "Probationary Officer"
  organization: string; // e.g. "Bankers' Selection Committee Secretariat (BSCS) - 10 Combined Banks"
  organizationBn?: string; // Bengali name e.g. "বাংলাদেশ ব্যাংক"
  organizationType: BdOrganizationType;
  sector: BdJobSector;
  vacancyCount?: string | number; // e.g. "1,598 Posts"
  gradeOrSalary?: string; // e.g. "Grade 10 (Tk. 16,000 - 38,640)" or "Consolidated Tk. 55,000"
  educationRequirement?: string; // e.g. "Bachelor's / Master's degree in any discipline"
  ageLimit?: string; // e.g. "18 to 30 years (32 years for quota candidates)"
  applicationFee?: string; // e.g. "Tk. 200 via Teletalk SMS" or "Free / Tk. 500"
  publishDate?: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
  circularUrl?: string; // Official PDF or circular notice link
  applyUrl: string; // Direct application URL (e.g. teletalk or bb erecruitment)
  sourcePortal: string; // "Teletalk AllJobs", "Bangladesh Bank eRecruitment", "Bdjobs Bank Portal", "BPSC Official"
  description?: string;
  location?: string; // e.g. "All Bangladesh" or "Dhaka"
  isVerifiedLive: boolean;
  featured?: boolean;
}

export interface BdGovtJobFilterOptions {
  sector?: "all" | BdJobSector;
  searchQuery?: string;
  organizationType?: "all" | BdOrganizationType;
  sort?: "deadline_asc" | "deadline_desc" | "newest" | "vacancies";
}

