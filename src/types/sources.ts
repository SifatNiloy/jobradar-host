export interface JobSourceConfig {
  id: string;
  name: string;
  domain: string;
  siteQuery: string; // e.g., "site:linkedin.com/jobs"
  category: "Aggregator" | "ATS Portal" | "Direct Company" | "AI Talent Network" | "Global Search";
  enabled: boolean;
  isCustom?: boolean;
  icon?: string;
  description?: string;
}

export const DEFAULT_JOB_SOURCES: JobSourceConfig[] = [
  {
    id: "src-global-web",
    name: "Anywhere on the Internet",
    domain: "*",
    siteQuery: "",
    category: "Global Search",
    enabled: true,
    description: "Search open web, all developer job boards, and company career pages worldwide"
  },
  {
    id: "src-linkedin",
    name: "LinkedIn",
    domain: "linkedin.com",
    siteQuery: "site:linkedin.com/jobs",
    category: "Aggregator",
    enabled: true,
    description: "Global professional network and job board"
  },
  {
    id: "src-nextventures",
    name: "Next Ventures",
    domain: "next-ventures.com",
    siteQuery: "site:next-ventures.com",
    category: "Direct Company",
    enabled: true,
    description: "Enterprise tech and digital recruitment network"
  },
  {
    id: "src-turing",
    name: "Turing",
    domain: "turing.com",
    siteQuery: "site:turing.com",
    category: "AI Talent Network",
    enabled: true,
    description: "AI-powered remote developer talent platform"
  },
  {
    id: "src-micro1",
    name: "Micro1",
    domain: "micro1.ai",
    siteQuery: "site:micro1.ai",
    category: "AI Talent Network",
    enabled: true,
    description: "AI platform connecting top software engineers with global startups"
  },
  {
    id: "src-remotive",
    name: "Remotive",
    domain: "remotive.com",
    siteQuery: "site:remotive.com",
    category: "Aggregator",
    enabled: true,
    description: "Curated software engineering and remote development jobs"
  },
  {
    id: "src-remoteok",
    name: "RemoteOK",
    domain: "remoteok.com",
    siteQuery: "site:remoteok.com/remote-jobs",
    category: "Aggregator",
    enabled: true,
    description: "Largest dedicated remote job board for developers"
  },
  {
    id: "src-greenhouse",
    name: "Greenhouse ATS",
    domain: "boards.greenhouse.io",
    siteQuery: "site:boards.greenhouse.io",
    category: "ATS Portal",
    enabled: true,
    description: "Direct career portal postings from top tech companies"
  },
  {
    id: "src-lever",
    name: "Lever ATS",
    domain: "jobs.lever.co",
    siteQuery: "site:jobs.lever.co",
    category: "ATS Portal",
    enabled: true,
    description: "Direct job listings on company Lever ATS boards"
  },
  {
    id: "src-ashby",
    name: "Ashby ATS",
    domain: "jobs.ashbyhq.com",
    siteQuery: "site:jobs.ashbyhq.com",
    category: "ATS Portal",
    enabled: true,
    description: "Modern ATS utilized by high-growth AI and developer tooling startups"
  },
  {
    id: "src-workable",
    name: "Workable",
    domain: "apply.workable.com",
    siteQuery: "site:apply.workable.com",
    category: "ATS Portal",
    enabled: true,
    description: "Global job openings across technology companies"
  },
  {
    id: "src-arbeitnow",
    name: "Arbeitnow",
    domain: "arbeitnow.com",
    siteQuery: "site:arbeitnow.com",
    category: "Aggregator",
    enabled: true,
    description: "European and international remote job opportunities"
  },
  {
    id: "src-jobicy",
    name: "Jobicy",
    domain: "jobicy.com",
    siteQuery: "site:jobicy.com",
    category: "Aggregator",
    enabled: true,
    description: "Curated remote developer positions with direct apply URLs"
  }
];
