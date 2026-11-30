/** Client-safe option lists shared by the job filters UI and the job query service. */

export const JOB_TRACKS = [
  { id: "my_skills", label: "Matches my skills" },
  { id: "all", label: "All tech roles" },
  { id: "software_engineering", label: "Software engineering" },
  { id: "ai_engineering", label: "AI / LLM engineering" },
  { id: "machine_learning", label: "Machine learning" },
  { id: "data_engineering", label: "Data engineering" },
  { id: "devops", label: "DevOps / Cloud" },
  { id: "annotation", label: "Data annotation & AI training" },
  { id: "internship", label: "Internships & entry level" },
] as const;

export const REMOTE_TYPES = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "onsite", label: "On-site" },
] as const;

export const SENIORITY_LEVELS = [
  { id: "intern", label: "Intern" },
  { id: "junior", label: "Junior" },
  { id: "mid", label: "Mid-level" },
  { id: "senior", label: "Senior" },
  { id: "lead", label: "Lead" },
  { id: "principal", label: "Principal" },
] as const;

export const DATE_RANGES = [
  { id: "all", label: "Any time" },
  { id: "24h", label: "Past 24 hours" },
  { id: "3d", label: "Past 3 days" },
  { id: "7d", label: "Past week" },
  { id: "30d", label: "Past month" },
] as const;

export const DATE_RANGE_HOURS: Record<string, number> = { "24h": 24, "3d": 72, "7d": 168, "30d": 720 };

export const JOB_SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "best_match", label: "Best match" },
  { id: "highest_salary", label: "Highest salary" },
] as const;

export const MIN_MATCH_OPTIONS = [
  { id: 0, label: "Any match" },
  { id: 50, label: "50%+" },
  { id: 70, label: "70%+" },
  { id: 85, label: "85%+" },
] as const;

export const PAGE_SIZES = [12, 24, 48] as const;

/** Location scopes. "bangladesh" and "worldwide" use smart eligibility rules; the rest match by place name. */
export const LOCATION_OPTIONS = [
  { id: "bangladesh", label: "Bangladesh", flag: "🇧🇩" },
  { id: "worldwide", label: "Worldwide remote", flag: "🌍" },
  { id: "usa", label: "United States", flag: "🇺🇸" },
  { id: "uk", label: "United Kingdom", flag: "🇬🇧" },
  { id: "germany", label: "Germany", flag: "🇩🇪" },
  { id: "canada", label: "Canada", flag: "🇨🇦" },
  { id: "australia", label: "Australia", flag: "🇦🇺" },
  { id: "india", label: "India", flag: "🇮🇳" },
  { id: "netherlands", label: "Netherlands", flag: "🇳🇱" },
  { id: "singapore", label: "Singapore", flag: "🇸🇬" },
  { id: "uae", label: "UAE", flag: "🇦🇪" },
  { id: "ireland", label: "Ireland", flag: "🇮🇪" },
  { id: "sweden", label: "Sweden", flag: "🇸🇪" },
  { id: "france", label: "France", flag: "🇫🇷" },
  { id: "spain", label: "Spain", flag: "🇪🇸" },
  { id: "poland", label: "Poland", flag: "🇵🇱" },
  { id: "japan", label: "Japan", flag: "🇯🇵" },
] as const;

export function labelFor(list: readonly { id: string | number; label: string }[], id: string | number): string {
  return list.find((o) => o.id === id)?.label ?? String(id);
}
