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
    id: "src-dataannotation",
    name: "DataAnnotation.tech",
    domain: "dataannotation.tech",
    siteQuery: "site:dataannotation.tech",
    category: "AI Talent Network",
    enabled: true,
    description: "AI model training, developer coding evaluations, and remote software work worldwide"
  },
  {
    id: "src-freehire",
    name: "Freehire.me",
    domain: "freehire.me",
    siteQuery: "site:freehire.me",
    category: "AI Talent Network",
    enabled: true,
    description: "Global direct remote tech and developer talent hiring platform"
  },
  {
    id: "src-outlier",
    name: "Outlier AI",
    domain: "outlier.ai",
    siteQuery: "site:outlier.ai",
    category: "AI Talent Network",
    enabled: true,
    description: "AI code training, prompt optimization, and software engineering evaluation worldwide"
  },
  {
    id: "src-mindrift",
    name: "Mindrift",
    domain: "mindrift.ai",
    siteQuery: "site:mindrift.ai",
    category: "AI Talent Network",
    enabled: true,
    description: "Global AI tutor & software engineering benchmark network"
  },
  {
    id: "src-alignerr",
    name: "Alignerr",
    domain: "alignerr.com",
    siteQuery: "site:alignerr.com",
    category: "AI Talent Network",
    enabled: true,
    description: "AI coding evaluation and developer data labeling network"
  },
  {
    id: "src-wellfound",
    name: "Wellfound (AngelList)",
    domain: "wellfound.com",
    siteQuery: "site:wellfound.com",
    category: "Aggregator",
    enabled: true,
    description: "Direct startup jobs, tech engineering openings, and founder hiring worldwide"
  },
  {
    id: "src-yc-startups",
    name: "YC Work at a Startup",
    domain: "workatastartup.com",
    siteQuery: "site:workatastartup.com",
    category: "Aggregator",
    enabled: true,
    description: "Direct engineering and tech openings at Y Combinator backed startups globally"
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
    id: "src-arcdev",
    name: "Arc.dev",
    domain: "arc.dev",
    siteQuery: "site:arc.dev/remote-jobs",
    category: "AI Talent Network",
    enabled: true,
    description: "Vetted remote software engineer platform for global talent"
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
    id: "src-linkedin-posts",
    name: "LinkedIn Social Feed Posts",
    domain: "linkedin.com",
    siteQuery: "site:linkedin.com/posts",
    category: "Aggregator",
    enabled: true,
    description: "Real-time feed updates, hiring announcements, and recruiter circulars on LinkedIn"
  },
  {
    id: "src-hackernews",
    name: "Hacker News (YC Founders)",
    domain: "news.ycombinator.com",
    siteQuery: "site:news.ycombinator.com",
    category: "Aggregator",
    enabled: true,
    description: "Direct startup founder hiring posts from monthly Ask HN: Who is hiring? threads"
  },
  {
    id: "src-himalayas",
    name: "Himalayas",
    domain: "himalayas.app",
    siteQuery: "site:himalayas.app/companies",
    category: "Aggregator",
    enabled: true,
    description: "Curated remote developer positions with full salary transparency and verified direct apply"
  },
  {
    id: "src-weworkremotely",
    name: "We Work Remotely",
    domain: "weworkremotely.com",
    siteQuery: "site:weworkremotely.com/remote-jobs",
    category: "Aggregator",
    enabled: true,
    description: "World's largest remote developer and engineer job community"
  },
  {
    id: "src-jobicy",
    name: "Jobicy",
    domain: "jobicy.com",
    siteQuery: "site:jobicy.com",
    category: "Aggregator",
    enabled: true,
    description: "Curated remote developer positions with direct apply URLs"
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
    id: "src-arbeitnow",
    name: "Arbeitnow",
    domain: "arbeitnow.com",
    siteQuery: "site:arbeitnow.com",
    category: "Aggregator",
    enabled: true,
    description: "European and international remote job opportunities"
  },
  {
    id: "src-levels-fyi",
    name: "Levels.fyi Jobs",
    domain: "levels.fyi",
    siteQuery: "site:levels.fyi/jobs",
    category: "Aggregator",
    enabled: true,
    description: "Top compensation tech jobs and engineering roles with verified salary data"
  },
  {
    id: "src-dice",
    name: "Dice",
    domain: "dice.com",
    siteQuery: "site:dice.com",
    category: "Aggregator",
    enabled: true,
    description: "Premier tech career platform for software engineers worldwide"
  },
  {
    id: "src-builtin",
    name: "Built In",
    domain: "builtin.com",
    siteQuery: "site:builtin.com",
    category: "Aggregator",
    enabled: true,
    description: "Tech company hubs, startup engineering roles, and remote opportunities"
  },
  {
    id: "src-remote-co",
    name: "Remote.co",
    domain: "remote.co",
    siteQuery: "site:remote.co",
    category: "Aggregator",
    enabled: true,
    description: "Curated 100% remote developer & tech opportunities worldwide"
  },
  {
    id: "src-working-nomads",
    name: "Working Nomads",
    domain: "workingnomads.com",
    siteQuery: "site:workingnomads.com",
    category: "Aggregator",
    enabled: true,
    description: "Curated digital nomad software engineering and tech careers"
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
    id: "src-smartrecruiters",
    name: "SmartRecruiters ATS",
    domain: "jobs.smartrecruiters.com",
    siteQuery: "site:jobs.smartrecruiters.com",
    category: "ATS Portal",
    enabled: true,
    description: "Direct enterprise tech openings across thousands of technology companies"
  },
  {
    id: "src-glassdoor",
    name: "Glassdoor",
    domain: "glassdoor.com",
    siteQuery: "site:glassdoor.com/job-listing",
    category: "Aggregator",
    enabled: true,
    description: "Verified company postings with authentic compensation details"
  },
  {
    id: "src-indeed",
    name: "Indeed & BD Indeed",
    domain: "indeed.com",
    siteQuery: "site:indeed.com/viewjob",
    category: "Aggregator",
    enabled: true,
    description: "World's largest job search engine including Bangladesh and global positions"
  },
  {
    id: "src-facebook-cse",
    name: "Facebook CSE Communities",
    domain: "facebook.com",
    siteQuery: "site:facebook.com/groups",
    category: "Global Search",
    enabled: true,
    description: "Verified developer hiring posts from Bangladesh and global CSE communities"
  },
  {
    id: "src-googlejobs",
    name: "Google Jobs",
    domain: "google.com",
    siteQuery: "site:google.com",
    category: "Global Search",
    enabled: true,
    description: "Google Jobs aggregated index of company careers and tech postings"
  },
  {
    id: "src-nextventures",
    name: "Next Ventures",
    domain: "next-ventures.com",
    siteQuery: "site:next-ventures.com",
    category: "Direct Company",
    enabled: true,
    description: "Enterprise tech and digital recruitment network"
  }
];
