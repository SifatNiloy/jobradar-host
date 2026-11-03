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

  // 1. Explicit Bangladesh location / country / cities / corporate zones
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
    location.includes("barishal") ||
    location.includes("rangpur") ||
    location.includes("mymensingh") ||
    location.includes("comilla") ||
    location.includes("bogura") ||
    location.includes("savar") ||
    location.includes("narayanganj") ||
    location.includes("gulshan") ||
    location.includes("banani") ||
    location.includes("mohakhali") ||
    location.includes("tejgaon") ||
    location.includes("motijheel") ||
    location.includes("uttara") ||
    location.includes("dhanmondi") ||
    location.includes("mirpur") ||
    location.includes("baridhara") ||
    location.includes("kawran bazar") ||
    location.includes("bhaluka");

  if (isBangladeshLocation) return true;

  // 2. Known Bangladesh portals and domains
  const BD_DOMAINS = ["bdjobs.com", "careerjet.com.bd", "bdtechjobs.com", "chakri.com", ".bd/"];
  if (BD_DOMAINS.some((d) => sourceUrl.includes(d) || sourceName.toLowerCase().includes(d))) return true;

  // 3. Description explicitly mentions office or hiring in Bangladesh / Dhaka / corporate hubs
  if (/\b(bangladesh|dhaka|chittagong|chattogram|sylhet|gulshan|banani|mohakhali|tejgaon|motijheel|uttara|dhanmondi|mirpur)\b/i.test(description)) {
    return true;
  }

  // 4. Verified Bangladesh employers across Tech, Telecom, Pharma, FMCG, Energy, Banks, Conglomerates & MNCs
  const BD_COMPANIES = [
    // Tech & Software
    "brain station 23", "bjit", "enosis", "kaz software", "tigerit", "reve systems",
    "selise", "therap bd", "therap", "wpdeveloper", "ollyo", "chaldal", "pathao", "shohoz",
    "shopup", "10 minute school", "shajgoj", "priyo", "bikroy", "bkash", "nagad", "upay",
    "robi axiata", "robi", "grameenphone", "datasoft", "nascenia", "optimizely bd", "cefalo",
    "inverse ai", "bitflux", "coders trust", "coderstrust", "sheba.xyz", "maya apa", "orjon",
    "deligram", "next ventures", "nextventures", "field nation", "samsung r&d", "srbd",
    "dynamic solution", "dsi", "kona software", "leadsoft", "southtech", "orbitax", "relisource",
    "braincraft", "vivasoft", "appscode", "shikho", "arogga", "amarstock", "sharetrip", "gozayaan",
    "truck lagbe", "walton",
    // FMCG & Consumer Goods
    "unilever", "reckitt", "procter & gamble", "p&g", "marico", "hemas", "emami", "dabur",
    "rspl health", "himalaya", "pidilite", "nestle", "nestlé", "perfetti van melle", "perfetti",
    "akij", "pran", "rfl", "meghna group", "mgi", "city group", "square group", "transcom",
    "aci limited", "aci", "bashundhara", "partex", "olympic industries",
    // Pharmaceuticals & Healthcare
    "square pharma", "square pharmaceuticals", "incepta", "beximco", "renata", "glaxosmithkline",
    "gsk", "sanofi", "novartis", "nuvista", "nipro jmi", "sun pharma", "sun pharmaceutical",
    "astrazeneca", "healthcare pharma", "healthcare pharmaceuticals", "eskayef", "sk+f",
    "aristopharma", "acme laboratories", "opsonin", "beacon pharma", "popular pharma",
    "evercare", "square hospital", "united hospital", "labaid", "roche", "bayer", "basf",
    // Telecommunication & Network
    "banglalink", "teletalk", "summit communications", "fiber@home", "amber it", "amberit",
    "link3", "carnival", "dot internet",
    // Energy, Oil & Power
    "chevron", "shell", "british petroleum", "bp bangladesh", "exxonmobil", "totalenergies",
    "petromax", "linde", "omera", "summit power",
    // Electronics & IT Multinationals
    "siemens", "ericsson", "huawei", "oppo", "xiaomi", "sony", "lg electronics",
    "panasonic", "philips", "whirlpool", "mitsubishi electric", "daewoo", "microsoft",
    "oracle", "ibm", "intel", "dell", "hp inc", "accenture",
    // Banking & Financial Institutions
    "brac bank", "city bank", "dutch-bangla", "dbbl", "eastern bank", "ebl",
    "standard chartered", "scb", "hsbc", "mutual trust bank", "mtb", "prime bank",
    "dhaka bank", "bank asia", "ucb", "islami bank", "idlc", "ipdc", "lankabangla",
    // Cement, Steel & Heavy Industry
    "lafargeholcim", "heidelberg", "cemex", "crown cement", "premier cement", "seven rings",
    "bsrm", "ksrm", "gph ispat", "anwar group",
    // Tobacco
    "british american tobacco", "batb", "bat bangladesh", "japan tobacco", "jti", "philip morris",
    // Logistics & Shipping
    "msc", "maersk", "cma cgm", "cosco", "hapag-lloyd", "dhl", "fedex", "ups", "aramex",
    "redx", "paperfly",
    // Beverages & Food
    "coca-cola", "pepsico", "arla food", "arla foods",
    // Agriculture, Chemicals & Paints
    "c.p. bangladesh", "syngenta", "a&e bangladesh", "berger paints", "asian paints",
    "kansai nerolac", "nippon paint", "jotun paint",
    // Engineering & Construction EPC
    "sumitomo", "marubeni", "hyundai engineering", "hyundai e&c", "sinohydro", "power china",
    "nippon koei", "smec", "samsung c&t", "posco e&c",
    // Fashion, Retail & Apparel
    "bata", "apex footwear", "l'oreal", "marks & spencer", "uniqlo", "fast retailing",
    "h&m", "inditex", "zara", "decathlon", "youngone",
    // Packaging & Textiles
    "avery dennison", "sml bangladesh", "itl bangladesh", "amann", "r-pac", "jf&i packaging",
    // Consulting & Auditing
    "kpmg", "ernst & young", "ey bangladesh", "deloitte", "pwc",
    // E-commerce & Marketplaces
    "daraz", "rokomari", "pickaboo", "foodpanda"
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
    const allJobs = await getStoredJobs();
    const savedEntries = await getSavedJobEntries();
    const now = Date.now();

    // Load candidate profile for resume-targeted scoring
    const profile = await getStoredProfile();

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

    // 4. Filter by seniority
    if (seniority && seniority !== "all") {
      filtered = filtered.filter((j) => (j.seniorityLevel || "").toLowerCase() === seniority.toLowerCase());
    }

    // 5. Filter by minimum match score
    if (minMatch > 0) {
      filtered = filtered.filter((j) => (j.match?.overallScore || 0) >= minMatch);
    }

    // 6. Filter by role / stack category
    if (category && category !== "all") {
      filtered = filtered.filter((j) => {
        const titleLower = j.title.toLowerCase();
        const reqSkillsLower = (j.requiredSkills || []).map((s) => s.toLowerCase());
        const prefSkillsLower = (j.preferredSkills || []).map((s) => s.toLowerCase());
        const allJobSkills = [...reqSkillsLower, ...prefSkillsLower];
        const descLower = (j.description || "").toLowerCase();
        const fullJobText = `${titleLower} ${descLower} ${allJobSkills.join(" ")}`;

        // Explicit non-tech exclusions
        const NON_TECH_TITLES = [
          "learning & development", "human resources", "hr ", "recruiter", "talent acquisition",
          "accountant", "accounting", "sales executive", "marketing specialist", "office assistant",
          "administrative assistant", "customer service", "receptionist"
        ];
        if (NON_TECH_TITLES.some((nt) => titleLower.includes(nt))) {
          return false;
        }

        // 1. DISCOVER JOBS BASED ON MY SKILLS ONLY
        if (category === "my_skills") {
          const userSkills = (profile?.skills || []).map((s) => s.name.toLowerCase().trim()).filter(Boolean);
          const preferredTitles = (profile?.preferredTitles || []).map((t) => t.toLowerCase().trim()).filter(Boolean);

          if (userSkills.length === 0 && preferredTitles.length === 0) {
            return true; // No profile skills set yet, allow all
          }

          // Check for title overlap with preferred titles
          const titleMatches = preferredTitles.some((prefTitle) => {
            const words = prefTitle.split(/\s+/).filter((w) => w.length > 2);
            return words.every((w) => titleLower.includes(w)) || titleLower.includes(prefTitle);
          });

          // Check for skill overlaps in job required/preferred skills or description
          const matchedSkills = userSkills.filter((skill) => {
            const skillNorm = skill.replace(/[\.\-]/g, " ");
            return (
              allJobSkills.some((js) => js.includes(skill) || skill.includes(js)) ||
              titleLower.includes(skill) ||
              new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(fullJobText) ||
              new RegExp(`\\b${skillNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(fullJobText)
            );
          });

          // Also check AI match score if computed
          const hasPositiveMatchScore = (j.match?.skillScore || 0) > 0 || (j.match?.overallScore || 0) >= 30;

          return titleMatches || matchedSkills.length > 0 || hasPositiveMatchScore;
        }

        // 2. ALL SOFTWARE ENGINEERING RELATED JOBS
        if (category === "software_engineering" || category === "swe" || category === "mern" || category === "python") {
          // Broad software engineering keywords (Python, JS, MERN, Go, Rust, PHP, Laravel, Java, C++, Web, Full Stack, Frontend, Backend)
          const sweJobKeywords = [
            "software engineer", "software developer", "developer", "full stack", "fullstack",
            "frontend", "backend", "web developer", "programmer", "sde", "solutions engineer",
            "python developer", "python engineer", "javascript", "typescript", "react", "next.js",
            "nextjs", "node", "nodejs", "mern", "vue", "angular", "go developer", "golang",
            "rust developer", "rust engineer", "php", "laravel", "symfony", "java developer",
            "java engineer", "spring boot", "c#", ".net", "dotnet", "c++", "ruby", "rails",
            "mobile developer", "ios developer", "android developer", "flutter", "react native",
            "api developer", "applications developer", "embedded software", "systems software"
          ];

          return sweJobKeywords.some((kw) => titleLower.includes(kw) || allJobSkills.some((s) => s.includes(kw))) ||
            (titleLower.includes("engineer") && !titleLower.includes("mechanical") && !titleLower.includes("civil") && !titleLower.includes("electrical"));
        }

        // 3. AI ENGINEERING JOBS
        if (category === "ai_engineering" || category === "ml_ai") {
          const aiKeywords = [
            "ai engineer", "artificial intelligence engineer", "ai developer", "ai specialist",
            "prompt engineer", "prompt engineering", "llm engineer", "llm developer", "genai",
            "generative ai", "ai solutions", "ai agent", "ai research engineer", "applied ai",
            "langchain", "llamaindex", "rag engineer", "forward deployed ai", "ai application",
            "ai software", "ai product engineer", "ai workflow", "llmops", "cognitive"
          ];

          const hasAiInTitle = aiKeywords.some((kw) => titleLower.includes(kw));
          const hasAiInSkills = allJobSkills.some((s) =>
            ["ai", "llm", "prompt engineering", "generative ai", "langchain", "llamaindex", "rag", "agents", "openai"].includes(s)
          );
          const hasAiInText = aiKeywords.some((kw) => descLower.includes(kw));

          return hasAiInTitle || hasAiInSkills || hasAiInText;
        }

        // 4. DATA ENGINEERING JOBS
        if (category === "data_engineering") {
          const dataEngKeywords = [
            "data engineer", "data engineering", "data platform", "etl developer", "etl engineer",
            "big data", "data pipeline", "database engineer", "data warehouse", "analytics engineer",
            "bi engineer", "spark", "pyspark", "snowflake", "databricks", "airflow", "dbt",
            "kafka", "hadoop", "data lake", "sql developer"
          ];

          const hasDataEngInTitle = dataEngKeywords.some((kw) => titleLower.includes(kw));
          const hasDataEngInSkills = allJobSkills.some((s) =>
            ["spark", "snowflake", "databricks", "airflow", "dbt", "kafka", "hadoop", "etl", "data engineering"].some((t) => s.includes(t))
          );

          return hasDataEngInTitle || hasDataEngInSkills || descLower.includes("data pipeline") || descLower.includes("data warehouse");
        }

        // 5. MACHINE LEARNING JOBS
        if (category === "machine_learning") {
          const mlKeywords = [
            "machine learning", "ml engineer", "mlops", "deep learning", "computer vision",
            "cv engineer", "nlp engineer", "natural language processing", "ml researcher",
            "applied scientist", "research scientist", "pytorch", "tensorflow", "keras",
            "hugging face", "scikit-learn", "model training", "reinforcement learning"
          ];

          const hasMlInTitle = mlKeywords.some((kw) => titleLower.includes(kw));
          const hasMlInSkills = allJobSkills.some((s) =>
            ["machine learning", "deep learning", "pytorch", "tensorflow", "computer vision", "nlp", "mlops"].some((t) => s.includes(t))
          );

          return hasMlInTitle || hasMlInSkills || descLower.includes("machine learning model");
        }

        // 6. DEVOPS JOBS
        if (category === "devops") {
          const devopsKeywords = [
            "devops", "sre", "site reliability", "platform engineer", "cloud engineer",
            "infrastructure engineer", "systems engineer", "cloud architect", "devsecops",
            "kubernetes", "docker", "terraform", "ansible", "ci/cd", "aws engineer", "gcp engineer",
            "azure engineer", "linux administrator"
          ];

          const hasDevopsInTitle = devopsKeywords.some((kw) => titleLower.includes(kw));
          const hasDevopsInSkills = allJobSkills.some((s) =>
            ["devops", "kubernetes", "docker", "terraform", "ci/cd", "aws", "gcp", "azure"].some((t) => s.includes(t))
          );

          return hasDevopsInTitle || hasDevopsInSkills;
        }

        // 7. ANNOTATION JOBS (PHOTO, VIDEO, AUDIO, TEXT ANNOTATION)
        if (category === "annotation" || category === "data_annotation") {
          const annotKeywords = [
            "annotation", "annotator", "data annotation", "data labeler", "data labeling",
            "photo annotation", "image annotation", "video annotation", "audio annotation",
            "speech annotation", "transcription", "transcriptionist", "ai trainer",
            "model evaluation", "rlhf", "model evaluator", "content rater", "content moderator",
            "quality rater", "evaluator", "data entry"
          ];

          const sourceLower = (j.sourceName || "").toLowerCase();
          const urlLower = (j.sourceUrl || "").toLowerCase();
          const isAnnotationSource =
            sourceLower.includes("dataannotation") ||
            sourceLower.includes("outlier") ||
            sourceLower.includes("mindrift") ||
            sourceLower.includes("alignerr") ||
            urlLower.includes("dataannotation.tech") ||
            urlLower.includes("outlier.ai") ||
            urlLower.includes("mindrift.ai") ||
            urlLower.includes("alignerr.com");

          const hasAnnotInTitle = annotKeywords.some((kw) => titleLower.includes(kw));
          const hasAnnotInSkills = allJobSkills.some((s) => annotKeywords.some((k) => s.includes(k)));
          const hasAnnotInText = annotKeywords.some((kw) => descLower.includes(kw));

          return hasAnnotInTitle || hasAnnotInSkills || isAnnotationSource || hasAnnotInText;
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
