import { NextRequest, NextResponse } from "next/server";
import { getStoredJobs, getSavedJobEntries, getStoredProfile } from "@/lib/storage";

const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60 days (2 months)

const CLOSED_PHRASES = [
  "no longer accepting applications",
  "not accepting applications",
  "job is closed",
  "job closed",
  "position closed",
  "position has been filled",
  "application closed",
  "this job is no longer available",
  "expired job",
  "job has expired",
  "vacancy closed",
  "deadline expired",
  "deadline passed"
];

function normalizedRemoteType(value: unknown): string {
  return typeof value === "string" ? value.toLowerCase().trim() : "";
}

function isBangladeshEligibleJob(job: {
  country?: string | null;
  location?: string | null;
  remoteType?: unknown;
  description?: string | null;
  company?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
}): boolean {
  const country = (job.country || "").toLowerCase().trim();
  const location = (job.location || "").toLowerCase().trim();
  const company = (job.company || "").toLowerCase().trim();
  const sourceUrl = (job.sourceUrl || "").toLowerCase().trim();
  const sourceName = (job.sourceName || "").toLowerCase().trim();
  const description = (job.description || "").toLowerCase();

  // Explicit foreign/overseas exclusion (e.g. US, UK, Germany remote roles)
  const isExplicitForeign = [
    "usa", "united states", "germany", "united kingdom", "uk", "canada", "australia", "minnesota", "london", "berlin"
  ].some((fc) => country === fc || location.includes(fc));
  if (isExplicitForeign) return false;

  // 1. Explicit Bangladesh location / country / cities
  const isBangladeshLocation =
    country.includes("bangladesh") ||
    country === "bd" ||
    location.includes("bangladesh") ||
    location.includes("dhaka") ||
    location.includes("chittagong") ||
    location.includes("chattogram") ||
    location.includes("sylhet") ||
    location.includes("rajshahi") ||
    location.includes("khulna") ||
    location.includes("gazipur") ||
    location.includes("barisal") ||
    location.includes("rangpur") ||
    location.includes("mymensingh") ||
    location.includes("comilla");

  if (isBangladeshLocation) return true;

  // 2. Known Bangladesh portals and domains
  const BD_DOMAINS = ["bdjobs.com", "careerjet.com.bd", "bdtechjobs.com", "chakri.com", ".bd/"];
  if (BD_DOMAINS.some((d) => sourceUrl.includes(d) || sourceName.toLowerCase().includes(d))) return true;

  // 3. Description explicitly mentions office or hiring in Bangladesh / Dhaka
  if (/\b(bangladesh|dhaka|chittagong|chattogram|sylhet)\b/i.test(description)) {
    return true;
  }

  // 4. Verified Bangladesh tech companies & employers
  const BD_COMPANIES = [
    "brain station 23", "bjit", "enosis", "kaz software", "tigerit", "reve systems",
    "selise", "therap bd", "therap", "wpdeveloper", "ollyo", "chaldal", "pathao", "shohoz",
    "shopup", "10 minute school", "shajgoj", "priyo", "bikroy", "bkash", "nagad",
    "robi axiata", "robi", "grameenphone", "datasoft", "nascenia", "optimizely bd", "cefalo",
    "inverse ai", "bitflux", "coders trust", "sheba.xyz", "maya apa", "orjon",
    "deligram", "next ventures", "nextventures"
  ];
  if (BD_COMPANIES.some((c) => company.includes(c))) {
    // Only match if the location isn't a foreign location or completely unspecified foreign remote
    return !location.includes("worldwide");
  }

  return false;
}

function isWorldwideJob(job: {
  country?: string | null;
  location?: string | null;
  remoteType?: unknown;
  description?: string | null;
}): boolean {
  const country = (job.country || "").toLowerCase().trim();
  const location = (job.location || "").toLowerCase().trim();
  const description = (job.description || "").toLowerCase();
  const remoteType = normalizedRemoteType(job.remoteType);

  if (country === "worldwide" || country === "remote" || location === "worldwide") return true;
  if (location.includes("worldwide") || location.includes("anywhere") || location.includes("work from anywhere") || location.includes("global")) return true;
  if (country.includes("worldwide") || country.includes("global")) return true;
  if (remoteType === "remote" && (location === "" || location === "n/a" || location === "remote")) return true;

  return /\b(worldwide|anywhere|work from anywhere|open to all locations|global remote)\b/i.test(description);
}

function matchesCountry(target: string, job: {
  country?: string | null;
  location?: string | null;
  remoteType?: unknown;
  description?: string | null;
  company?: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
}): boolean {
  const jobCountry = (job.country || "").toLowerCase().trim();
  const jobLocation = (job.location || "").toLowerCase().trim();
  const jobDesc = (job.description || "").toLowerCase();

  if (target === "bangladesh" || target === "bd") {
    return isBangladeshEligibleJob(job);
  }
  if (target === "worldwide" || target === "remote") {
    return isWorldwideJob(job);
  }
  if (target === "usa" || target === "united states" || target === "us") {
    return (
      jobCountry === "usa" ||
      jobCountry.includes("united states") ||
      jobCountry.includes("usa") ||
      jobLocation.includes("united states") ||
      jobLocation.includes("usa") ||
      /\b(us remote|united states|u\.s\.)\b/i.test(jobDesc)
    );
  }
  if (target === "uk" || target === "united kingdom") {
    return (
      jobCountry === "uk" ||
      jobCountry.includes("united kingdom") ||
      jobLocation.includes("london") ||
      jobLocation.includes("united kingdom") ||
      /\b(uk remote|united kingdom)\b/i.test(jobDesc)
    );
  }
  if (target === "germany") {
    return (
      jobCountry.includes("germany") ||
      jobCountry.includes("deutschland") ||
      jobLocation.includes("germany") ||
      jobLocation.includes("berlin") ||
      jobLocation.includes("munich") ||
      jobLocation.includes("frankfurt") ||
      jobLocation.includes("hamburg")
    );
  }
  if (target === "india") {
    return (
      jobCountry.includes("india") ||
      jobLocation.includes("india") ||
      jobLocation.includes("bangalore") ||
      jobLocation.includes("bengaluru") ||
      jobLocation.includes("delhi") ||
      jobLocation.includes("hyderabad") ||
      jobLocation.includes("mumbai") ||
      jobLocation.includes("pune")
    );
  }
  if (target === "canada") {
    return (
      jobCountry.includes("canada") ||
      jobLocation.includes("canada") ||
      jobLocation.includes("toronto") ||
      jobLocation.includes("vancouver") ||
      jobLocation.includes("montreal") ||
      jobLocation.includes("ottawa")
    );
  }
  if (target === "australia") {
    return (
      jobCountry.includes("australia") ||
      jobLocation.includes("australia") ||
      jobLocation.includes("sydney") ||
      jobLocation.includes("melbourne") ||
      jobLocation.includes("brisbane")
    );
  }

  return jobCountry.includes(target) || jobLocation.includes(target);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase().trim() || "";
    const category = searchParams.get("category")?.toLowerCase().trim() || "all";
    const remoteType = searchParams.get("remoteType");
    const countriesParam = searchParams.get("countries") || searchParams.get("country") || "";
    const seniority = searchParams.get("seniority");
    const minMatch = searchParams.get("minMatch") ? Number(searchParams.get("minMatch")) : 0;
    const dateRange = searchParams.get("dateRange") || "all";
    const sort = searchParams.get("sort") || "newest";
    const resumeId = searchParams.get("resumeId") || undefined;
    // By default, only show jobs with some skill relevance (skillScore > 0)
    // User can override with minMatch=0 to see all jobs
    const showAllSkills = searchParams.get("minMatch") === "0";

    const allJobs = await getStoredJobs();
    const savedEntries = await getSavedJobEntries();
    const now = Date.now();

    // Load candidate profile for experience gap evaluation and resume-targeted scoring
    let userExp = 2;
    let profile = await getStoredProfile();
    try {
      if (profile?.yearsOfExperience) {
        userExp = profile.yearsOfExperience;
      }
      const targetedResume = resumeId
        ? profile.resumes?.find((r) => r.id === resumeId)
        : profile.resumes?.find((r) => r.isActive) || profile.resume;

      if (targetedResume?.extractedData?.yearsOfExperience !== undefined) {
        userExp = targetedResume.extractedData.yearsOfExperience;
      }
    } catch {}

    // If resumeId is specified, re-score jobs dynamically against this targeted resume
    let evaluatedJobs = allJobs;
    if (resumeId && profile) {
      const { computeJobMatch } = await import("@/services/ai/scorer");
      evaluatedJobs = await Promise.all(
        allJobs.map(async (job) => {
          const match = await computeJobMatch(job, profile, { resumeId });
          return { ...job, match };
        })
      );
    }

    // 0. Filter out closed, expired, junk pages, or >60 days old jobs
    const JUNK_PATTERNS = [
      "one moment", "just a moment", "oauth", "tutorial", "quick start",
      "hire freelance", "pick the account", "job section", "redefining global",
      "checking your browser", "security check", "we work remotely |",
      "developers | toptal", "hire ", "interview questions", "interview: questions",
      "job description template", "openings)", "learning & development",
      "candidate profile", "help me choose", "talent pool", "resume of"
    ];

    const activeValidJobs = evaluatedJobs.filter((j) => {
      const fullText = `${j.title} ${j.company} ${j.description}`.toLowerCase();
      const titleLower = (j.title || "").toLowerCase();

      // Reject explicitly closed or expired status
      if (j.status === "CLOSED" || j.status === "EXPIRED") {
        return false;
      }

      // Reject specifically known expired/closed listings
      if (j.id.includes("3m8fhf") || j.sourceUrl?.includes("4453448431")) {
        return false;
      }

      // Reject non-job titles, templates, guides, or candidate profiles
      if (JUNK_PATTERNS.some((p) => titleLower.includes(p))) {
        return false;
      }

      if (CLOSED_PHRASES.some((phrase) => fullText.includes(phrase))) {
        return false;
      }

      // Check if description specifies a past application deadline
      const deadlineMatch = fullText.match(/(?:last date of application|application deadline|deadline)[\s:]*(\d{1,2}\s+[a-z]+\s+\d{4}|\d{4}-\d{2}-\d{2})/i);
      if (deadlineMatch && deadlineMatch[1]) {
        const deadlineDate = new Date(deadlineMatch[1]);
        if (!isNaN(deadlineDate.getTime()) && deadlineDate.getTime() < now) {
          return false; // Deadline has expired!
        }
      }

      if (j.postedAt) {
        const postedMs = new Date(j.postedAt).getTime();
        if (!isNaN(postedMs)) {
          const ageMs = now - postedMs;
          if (ageMs > MAX_AGE_MS || ageMs < - (7 * 24 * 60 * 60 * 1000)) {
            return false; // older than 60 days
          }
        }
      }
      return true;
    });

    let filtered = activeValidJobs.map((job) => ({
      ...job,
      savedStatus: savedEntries[job.id]?.status || null,
      savedNotes: savedEntries[job.id]?.notes || null
    }));

    // 1. Filter by search query
    if (q) {
      filtered = filtered.filter((j) => {
        const text = `${j.title} ${j.company} ${j.location} ${j.description} ${j.requiredSkills.join(" ")} ${j.preferredSkills.join(" ")}`.toLowerCase();
        return text.includes(q);
      });
    }

    // 2. Filter by multi-country selection / scope
    // Worldwide jobs ONLY show when user explicitly requests Worldwide / Remote or All Locations
    if (countriesParam && countriesParam !== "all") {
      const selectedCountries = countriesParam
        .split(",")
        .map((c) => c.toLowerCase().trim())
        .filter(Boolean);

      if (selectedCountries.length > 0) {
        filtered = filtered.filter((j) => {
          return selectedCountries.some((target) => matchesCountry(target, j));
        });
      }
    }

    // 3. Filter by remote arrangement (exact and case-insensitive)
    if (remoteType && remoteType !== "all") {
      filtered = filtered.filter((j) => (j.remoteType || "").toLowerCase().trim() === remoteType.toLowerCase().trim());
    }

    // 4. Filter by seniority & 1-year experience gap rule
    if (seniority && seniority !== "all") {
      filtered = filtered.filter((j) => (j.seniorityLevel || "").toLowerCase() === seniority.toLowerCase());
    } else {
      // By default when browsing, respect candidate's experience level:
      // Exclude roles with an insurmountable experience gap (> 1 year, e.g. 4+ year Senior roles for a 2-year developer)
      filtered = filtered.filter((j) => {
        const reqExp = j.experienceMin ?? (j.seniorityLevel === "senior" || j.title.toLowerCase().includes("senior") ? 4 : 2);
        const expGap = reqExp - userExp;
        // Allow roles where gap is <= 1 year
        return expGap <= 1;
      });
    }

    // 5. Filter by minimum match score
    // Default behavior: hide completely irrelevant jobs (skillScore = 0)
    if (!showAllSkills) {
      filtered = filtered.filter((j) => {
        const skillScore = j.match?.skillScore;
        if (skillScore === undefined || skillScore === null) return true; // unscored jobs, keep
        if (skillScore === 0) {
          // Only hide if it had skills listed (we truly evaluated it and found 0 matches)
          const hasSkills = (j.requiredSkills?.length || 0) + (j.preferredSkills?.length || 0) > 0;
          return !hasSkills;
        }
        return true;
      });
    }
    if (minMatch > 0) {
      filtered = filtered.filter((j) => (j.match?.overallScore || 0) >= minMatch);
    }

    // 6. Filter by role / stack category
    if (category && category !== "all") {
      filtered = filtered.filter((j) => {
        const titleLower = j.title.toLowerCase();
        const reqSkillsLower = (j.requiredSkills || []).map((s) => s.toLowerCase());
        const descLower = (j.description || "").toLowerCase();

        // Explicit non-tech exclusions
        const NON_TECH_TITLES = [
          "learning & development", "human resources", "hr ", "recruiter", "talent acquisition",
          "accountant", "accounting", "sales executive", "marketing specialist", "office assistant",
          "administrative assistant", "customer service", "receptionist"
        ];
        if (NON_TECH_TITLES.some((nt) => titleLower.includes(nt))) {
          return false;
        }

        if (category === "mern") {
          const hasMernInTitle =
            titleLower.includes("mern") ||
            titleLower.includes("react") ||
            titleLower.includes("next.js") ||
            titleLower.includes("nextjs") ||
            titleLower.includes("node") ||
            titleLower.includes("frontend") ||
            titleLower.includes("full stack") ||
            titleLower.includes("fullstack");

          const hasMernSkills = reqSkillsLower.some((s) =>
            s.includes("react") || s.includes("next") || s.includes("node") ||
            s.includes("mongo") || s.includes("express") || s.includes("mern")
          );

          // Disallow pure Python / Django jobs without MERN skills
          const isPythonOnly = (titleLower.includes("python") || titleLower.includes("django")) && !hasMernSkills;
          if (isPythonOnly) return false;

          return (hasMernInTitle && hasMernSkills) ||
            titleLower.includes("mern") ||
            descLower.includes("mern stack") ||
            (hasMernSkills && (titleLower.includes("engineer") || titleLower.includes("developer")));
        }

        if (category === "python") {
          return (
            titleLower.includes("python") ||
            titleLower.includes("django") ||
            titleLower.includes("fastapi") ||
            titleLower.includes("flask") ||
            reqSkillsLower.some((s) => ["python", "django", "fastapi", "flask"].includes(s))
          );
        }

        if (category === "ml_ai") {
          return (
            titleLower.includes("machine learning") ||
            titleLower.includes("artificial intelligence") ||
            titleLower.includes("ai ") ||
            titleLower.includes("ml ") ||
            titleLower.includes("llm") ||
            titleLower.includes("data science") ||
            titleLower.includes("deep learning") ||
            reqSkillsLower.some((s) => ["machine learning", "pytorch", "tensorflow", "llm", "ai", "deep learning"].includes(s))
          );
        }

        if (category === "swe") {
          return (
            titleLower.includes("software engineer") ||
            titleLower.includes("developer") ||
            titleLower.includes("full stack") ||
            titleLower.includes("frontend") ||
            titleLower.includes("backend") ||
            titleLower.includes("programmer") ||
            titleLower.includes("sde")
          );
        }

        if (category === "data_annotation") {
          return (
            titleLower.includes("annotation") ||
            titleLower.includes("data entry") ||
            titleLower.includes("transcription") ||
            titleLower.includes("content moderator") ||
            titleLower.includes("rater") ||
            reqSkillsLower.some((s) => s.includes("annotation") || s.includes("data entry"))
          );
        }

        if (category === "internship") {
          return (
            j.employmentType === "internship" ||
            j.seniorityLevel === "intern" ||
            titleLower.includes("intern") ||
            titleLower.includes("trainee") ||
            titleLower.includes("fresher") ||
            titleLower.includes("entry level") ||
            titleLower.includes("junior")
          );
        }

        return true;
      });
    }

    // 7. Filter by date range
    if (dateRange && dateRange !== "all") {
      const hoursMap: Record<string, number> = {
        "24h": 24,
        "3d": 72,
        "7d": 168,
        "30d": 720
      };
      const rangeMs = (hoursMap[dateRange] || 720) * 60 * 60 * 1000;
      filtered = filtered.filter((j) => {
        if (!j.postedAt) return false;
        const postedMs = new Date(j.postedAt).getTime();
        return !isNaN(postedMs) && now - postedMs <= rangeMs;
      });
    }

    // 8. Sort: Default is newest first
    filtered.sort((a, b) => {
      const timeA = new Date(a.postedAt || "1970-01-01").getTime();
      const timeB = new Date(b.postedAt || "1970-01-01").getTime();

      if (sort === "newest") {
        return timeB - timeA;
      }
      if (sort === "best_match") {
        const scoreDiff = (b.match?.overallScore || 0) - (a.match?.overallScore || 0);
        if (Math.abs(scoreDiff) >= 5) {
          return scoreDiff;
        }
        return timeB - timeA; // Tie-breaker: latest job first
      }
      if (sort === "highest_salary") {
        const salDiff = (b.salaryMax || b.salaryMin || 0) - (a.salaryMax || a.salaryMin || 0);
        if (salDiff !== 0) return salDiff;
        return timeB - timeA;
      }
      return timeB - timeA;
    });

    return NextResponse.json({
      jobs: filtered,
      total: filtered.length,
      allTotal: activeValidJobs.length
    });
  } catch (error: any) {
    console.error("API /api/jobs error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch jobs" }, { status: 500 });
  }
}
