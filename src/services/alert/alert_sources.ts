import { RawDiscoveredJob } from "@/types/job";
import { fetchBDJobsSweep } from "../jobs/sources/bdjobs";
import { searchLinkedInGuestJobs, LinkedInGuestQuery } from "../jobs/sources/linkedin";
import { fetchTeletalkBankCirculars } from "../jobs/sources/teletalk_banks";
import { fetchDDGJobs } from "../jobs/sources/ddg_search";
import { fetchEuraxessDoctoralOffers } from "../jobs/sources/euraxess";
import { AlertCategoryId } from "./alert_categories";

/**
 * Personalized sweeps for the Telegram alert. They cover what the tech-track discovery
 * engine cannot: Bangladeshi banks, management-trainee programs, Math/Physics/ICT teaching,
 * any-background posts (incl. Facebook groups), cybersecurity / enterprise IT, analytics,
 * and remote AI-training / annotation gigs.
 */

export interface SweepJob {
  raw: RawDiscoveredJob;
  origin: string;
  hint?: AlertCategoryId;
}

// Bdjobs functional categories swept completely (ids verified against the Bdjobs API)
const BDJOBS_CATEGORIES: Array<{ id: number; label: string; hint?: AlertCategoryId }> = [
  { id: 2, label: "Bank / Non-Bank Financial Institution", hint: "banking" },
  { id: 4, label: "Education / Training" },
  { id: 8, label: "IT & Telecommunication" },
  { id: 13, label: "Research / Consultancy" },
  { id: 15, label: "Data Entry / Operator / BPO" },
  { id: 27, label: "Commercial / Export-Import" },
  { id: 3, label: "Supply Chain / Procurement" },
  { id: 30, label: "Digital Marketing" },
];

// Cross-category keyword searches on Bdjobs (MTO programs and analytics roles sit in many categories)
const BDJOBS_KEYWORDS = [
  "management trainee", "trainee", "graduate", "any discipline", "fresher", "probationary officer",
  "data analyst", "business analyst", "MIS", "analytics", "data scientist", "machine learning", "AI",
  "cyber security", "information security", "SOC", "network engineer", "system administrator", "IT officer",
  "physics", "mathematics", "ICT", "teacher", "lecturer", "instructor",
  // Revenue skills
  "business development", "B2B", "corporate sales", "digital marketing", "performance marketing", "SEO", "Google Ads",
  // Export trade & physical commerce
  "export", "import", "merchandiser", "e-commerce", "international trade",
];

const LINKEDIN_BD_KEYWORDS = [
  // Teaching
  "Physics Teacher", "Mathematics Teacher", "ICT Teacher", "Computer Science Teacher", "Science Teacher",
  "Physics Lecturer", "Computer Science Lecturer", "Programming Instructor", "Robotics Instructor",
  // Management trainee & graduate programs
  "Management Trainee", "Graduate Trainee", "Trainee Officer", "Probationary Officer", "Young Professional",
  // Banking
  "Bank Officer", "Trainee Assistant Officer", "Cash Officer",
  // Data & analytics
  "Data Analyst", "Business Analyst", "MIS Executive", "Data Scientist", "BI Analyst",
  // Cybersecurity & enterprise IT
  "SOC Analyst", "Cyber Security", "Information Security", "Network Engineer", "System Administrator",
  "IT Compliance", "IT Audit", "IT Officer", "Cloud Engineer",
  // Open to any background
  "Fresh Graduate", "Entry Level",
  // Revenue skills
  "Business Development Executive", "Digital Marketing Executive", "Performance Marketing", "SEO Specialist", "Corporate Sales",
  // Export trade & physical commerce
  "Export Executive", "Commercial Executive", "Merchandiser", "Supply Chain Officer", "E-commerce Executive",
];

const LINKEDIN_REMOTE_KEYWORDS = [
  "Data Annotator", "AI Trainer", "Physics Expert", "Mathematics Expert", "Bengali Language",
  "Transcription", "Search Quality Rater", "SOC Analyst", "Cyber Security Analyst", "Data Analyst",
  "AI Security", "Junior Data Scientist",
  // AI STEM & Bangla evaluation
  "LLM Evaluator", "AI Tutor", "STEM Expert", "Bengali AI", "Bangla",
  // Revenue skills
  "SEO Specialist", "Performance Marketing", "Sales Development Representative", "Business Development Representative",
];

// Salaried PhD positions (employment contracts in DE / NL / Nordics / CH / AT / BE)
const LINKEDIN_EUROPE_QUERIES: LinkedInGuestQuery[] = [
  { keywords: "PhD Machine Learning", location: "Germany" },
  { keywords: "PhD Computer Science", location: "Germany" },
  { keywords: "Doctoral Researcher", location: "Germany" },
  { keywords: "PhD Physics", location: "Germany" },
  { keywords: "PhD Candidate", location: "Netherlands" },
  { keywords: "PhD Position", location: "Sweden" },
  { keywords: "PhD", location: "Switzerland" },
  { keywords: "PhD", location: "Denmark" },
  { keywords: "PhD", location: "Norway" },
  { keywords: "PhD", location: "Finland" },
  { keywords: "PhD", location: "Belgium" },
  { keywords: "PhD", location: "Austria" },
];

const BROAD_WEB_QUERIES = [
  // Facebook groups & pages (Bangladesh)
  'site:facebook.com "physics teacher" Dhaka',
  'site:facebook.com "math teacher" OR "mathematics teacher" Dhaka',
  'site:facebook.com "ICT teacher" Dhaka',
  'site:facebook.com "শিক্ষক নিয়োগ" পদার্থবিজ্ঞান',
  'site:facebook.com "শিক্ষক নিয়োগ" গণিত',
  'site:facebook.com "শিক্ষক নিয়োগ" আইসিটি',
  'site:facebook.com "management trainee" Bangladesh 2026',
  'site:facebook.com "any discipline" job Dhaka 2026',
  'site:facebook.com "যেকোনো বিষয়" নিয়োগ বিজ্ঞপ্তি 2026',
  'site:facebook.com/groups "we are hiring" Dhaka "fresh graduate"',
  'site:facebook.com/groups hiring "data analyst" Dhaka',
  'site:facebook.com/groups hiring "SOC analyst" OR "cyber security" Bangladesh',
  'site:linkedin.com/posts "hiring" "physics teacher" OR "math teacher" Dhaka',
  'site:linkedin.com/posts "hiring" "management trainee" Bangladesh',
  // Bank circulars (public & private)
  '"bank" "job circular" 2026 officer Bangladesh',
  '"Bankers Selection Committee" circular 2026',
  '"Trainee Assistant Officer" bank 2026',
  '"Probationary Officer" bank Bangladesh 2026',
  '"Management Trainee Officer" bank Bangladesh 2026',
  '"Senior Officer" "Sonali Bank" OR "Janata Bank" OR "Agrani Bank" OR "Rupali Bank" circular 2026',
  // English & Bangla medium schools
  '"physics teacher" "english medium" Dhaka 2026',
  '"math teacher" "english medium" Dhaka 2026',
  '"Cambridge" OR "Edexcel" school "physics teacher" Dhaka',
  // Telecom / MNC graduate programs and analytics
  '"Grameenphone" OR "Robi" OR "Banglalink" "management trainee" 2026',
  '"Unilever" OR "BAT" OR "Nestle" OR "Reckitt" "management trainee" Bangladesh 2026',
  '"data analyst" Dhaka hiring 2026',
  '"SOC analyst" Dhaka 2026',
  // Remote AI training / annotation open to Bangladesh
  'site:outlier.ai physics OR mathematics OR coding',
  'site:mindrift.ai physics OR mathematics OR coding',
  'site:alignerr.com physics OR math OR "computer science"',
  'site:dataannotation.tech remote',
  '"Bengali" "AI trainer" OR "language expert" remote 2026',
  '"Bengali speakers" remote annotation OR transcription 2026',
  'site:jobs.lever.co "Bengali" remote',
  'site:boards.greenhouse.io "Bengali"',
  '"physics expert" "AI training" remote 2026',
  // Remote cybersecurity & analytics
  'site:himalayas.app "Security Analyst"',
  'site:himalayas.app "Data Analyst"',
  'site:weworkremotely.com "Data Analyst"',
  '"SOC Analyst" remote worldwide 2026',
  '"AI Security Engineer" remote 2026',
  // AI STEM & Bangla evaluation gigs
  '"Bengali" OR "Bangla" "AI" evaluator OR rater OR reviewer remote 2026',
  '"STEM" "AI tutor" OR "AI trainer" remote physics OR mathematics 2026',
  'site:jobs.ashbyhq.com "Bengali" OR "Bangla"',
  'site:welocalize.com OR site:rws.com "Bengali" remote',
  'site:mercor.com physics OR mathematics OR "computer science"',
  // MNC & bank MTO / graduate programs in Bangladesh
  '"Unilever Future Leaders" OR "UFLP" Bangladesh 2026',
  '"BAT Bangladesh" OR "British American Tobacco Bangladesh" "management trainee" 2026',
  '"Nestle Bangladesh" OR "Reckitt" OR "Marico Bangladesh" "management trainee" 2026',
  '"bKash" OR "BRAC Bank" OR "City Bank" OR "Eastern Bank" "management trainee" 2026',
  '"Standard Chartered" "International Graduate Programme" Bangladesh 2026',
  '"Grameenphone" "Next Business Leader" OR "management trainee" 2026',
  // Revenue skills: paid ads, SEO / GEO, B2B sales
  '"performance marketing" OR "paid ads" OR "media buyer" Dhaka hiring 2026',
  '"SEO" OR "GEO" OR "generative engine optimization" specialist remote hiring 2026',
  '"B2B sales" OR "business development representative" remote Asia 2026',
  '"SaaS" "account executive" OR "SDR" Bangladesh 2026',
  // Export trade & physical commerce (Bangladesh)
  '"export" "commercial executive" OR "export executive" Dhaka 2026',
  '"merchandiser" OR "buying house" job Dhaka 2026',
  '"Amazon" "virtual assistant" OR "account manager" e-commerce Bangladesh 2026',
  // Salaried PhD & funded Master's in Europe
  'site:euraxess.ec.europa.eu PhD "machine learning" OR "artificial intelligence"',
  'site:academicpositions.com PhD "machine learning" OR "computer science"',
  '"PhD position" "machine learning" OR "artificial intelligence" Germany 2026 salary TV-L',
  '"doctoral researcher" "computer science" OR physics Netherlands OR Sweden OR Denmark 2026',
  '"Erasmus Mundus" scholarship "artificial intelligence" OR "data science" OR "computer science" 2027',
  '"DAAD" scholarship master "computer science" OR "data science" Bangladesh 2027',
  'site:mpg.de OR site:helmholtz.de PhD position computer science OR physics 2026',
];

export interface SweepOptions {
  sinceDays: number;
  searchBudgetSec: number;
}

export async function runPersonalizedSweeps(options: SweepOptions): Promise<SweepJob[]> {
  const windowSeconds = Math.max(1, options.sinceDays) * 24 * 60 * 60;

  const bdjobsTask = fetchBDJobsSweep({
    categories: BDJOBS_CATEGORIES.map((c) => c.id),
    keywords: BDJOBS_KEYWORDS,
    sinceDays: options.sinceDays,
    maxPagesPerCategory: 5,
  }).then((items) =>
    items.map(({ job, categoryId }) => {
      const cat = BDJOBS_CATEGORIES.find((c) => c.id === categoryId);
      return { raw: job, origin: `Bdjobs ${cat ? `(${cat.label})` : "(keyword)"}`, hint: cat?.hint } as SweepJob;
    })
  );

  const linkedInQueries: LinkedInGuestQuery[] = [
    ...LINKEDIN_BD_KEYWORDS.map((keywords) => ({ keywords, location: "Bangladesh" })),
    ...LINKEDIN_REMOTE_KEYWORDS.map((keywords) => ({ keywords, location: "Worldwide", remoteOnly: true })),
  ];
  const linkedInTask = (async () => {
    const general = await searchLinkedInGuestJobs(linkedInQueries, {
      pageOffsets: [0, 25],
      timeWindow: `r${windowSeconds}`,
      concurrency: 5,
    });
    const europe = await searchLinkedInGuestJobs(LINKEDIN_EUROPE_QUERIES, {
      pageOffsets: [0, 25],
      timeWindow: `r${windowSeconds}`,
      concurrency: 4,
    });
    return [
      ...general.map((raw) => ({ raw, origin: "LinkedIn (personalized)" }) as SweepJob),
      ...europe.map((raw) => ({ raw, origin: "LinkedIn (Europe PhD)" }) as SweepJob),
    ];
  })();

  const teletalkTask = fetchTeletalkBankCirculars({ sinceDays: options.sinceDays }).then((jobs) =>
    jobs.map((raw) => ({ raw, origin: "Teletalk Alljobs", hint: "banking" as AlertCategoryId }) as SweepJob)
  );

  const euraxessTask = fetchEuraxessDoctoralOffers({ pages: 12, sinceDays: options.sinceDays }).then((jobs) =>
    jobs.map((raw) => ({ raw, origin: "EURAXESS", hint: "europe_study" as AlertCategoryId }) as SweepJob)
  );

  const webTask = fetchDDGJobs({
    queries: BROAD_WEB_QUERIES,
    broad: true,
    countries: ["Bangladesh", "Worldwide"],
    domains: ["*"],
    limit: 150,
    track: "all",
    budgetSec: options.searchBudgetSec,
  }).then((jobs) => jobs.map((raw) => ({ raw, origin: "Web & Facebook search" }) as SweepJob));

  const labels = ["Bdjobs sweep", "LinkedIn personalized", "Teletalk banks", "Web & Facebook search", "EURAXESS (Europe PhD)"];
  const settled = await Promise.allSettled([bdjobsTask, linkedInTask, teletalkTask, webTask, euraxessTask]);

  const out: SweepJob[] = [];
  settled.forEach((s, i) => {
    if (s.status === "fulfilled") {
      console.log(`   [Personalized] ${labels[i]}: ${s.value.length} jobs`);
      out.push(...s.value);
    } else {
      console.warn(`   [Personalized] ${labels[i]} failed:`, s.reason);
    }
  });
  return out;
}
