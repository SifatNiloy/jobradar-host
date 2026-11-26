/**
 * Strict validator to guarantee discovered items are GENUINE JOB VACANCIES,
 * preventing educational articles, blogs, software download links, documentation,
 * career encyclopedias, or marketing pages from ever entering the JobRadar candidate pool or alerts.
 */

// 1. Blacklisted Educational, Career Counseling, Course Provider & Content Aggregator Domains
export const NON_JOB_DOMAINS: string[] = [
  // Course platforms, bootcamps & online education
  "udacity.com",
  "coursera.org",
  "edx.org",
  "codecademy.com",
  "simplilearn.com",
  "springboard.com",
  "datacamp.com",
  "pluralsight.com",
  "khanacademy.org",
  "upgrad.com",
  "scaler.com",
  "skillshare.com",
  "brainstation.io",
  "freecodecamp.org",
  "geeksforgeeks.org",
  "w3schools.com",
  "tutorialspoint.com",
  "javatpoint.com",
  "programiz.com",
  "guru99.com",
  "educative.io",
  "baeldung.com",
  "udemy.com",

  // Career encyclopedias, guidance, salary guides & resume builders
  "careerexplorer.com",
  "zippia.com",
  "techtarget.com",
  "investopedia.com",
  "targetjobs.co.uk",
  "theforage.com",
  "careerfoundry.com",
  "jobhero.com",
  "myperfectresume.com",
  "novoresume.com",
  "resumegenius.com",
  "zety.com",
  "careerkarma.com",
  "courseroot.com",

  // Articles, blogging, media, wikis & discussions
  "medium.com",
  "dev.to",
  "substack.com",
  "wikipedia.org",
  "quora.com",
  "reddit.com",
  "youtube.com",
  "vimeo.com",
  "clutch.co",
  "goodfirms.co",
  "g2.com",
  "trustpilot.com",
  "capterra.com",
  "softwareadvice.com",
  "builtin.com/articles",
  "builtin.com/learn",

  // Interview practice & coding contest platforms
  "interviewbit.com",
  "leetcode.com",
  "hackerrank.com",
  "roadmap.sh",
  "topcoder.com",
  "codewars.com",
  "kaggle.com/learn",
  "kaggle.com/discussions"
];

// 2. Non-Job URL Paths (Reject educational articles, guides, software downloads, documentation, career encyclopedias)
export const NON_JOB_URL_REGEX =
  /(?:^|\/|\.)(?:guides?|blogs?|articles?|news|press-releases?|downloads?|software-download|docs?|documentation|tutorials?|learn|resources?|features?|pricing|products?|case-stud(?:y|ies)|webinars?|events?|templates?|community|help|support|faq|knowledge-base|topics?|courses?|bootcamps?|degrees?|programs?|nanodegrees?|syllabus|curriculum|career-advice|career-paths?|career-profiles?|career-guide|careers-guide|what-is|what-does|how-to|salary|salaries|salary-guide|insights?|whitepapers?|ebooks?|podcasts?|handbook|handbooks)(?:\/|$|\?|#)/i;

// 3. Non-Job Title Patterns (Articles, questions, listicles, downloads, release notes)
export const NON_JOB_TITLE_REGEX: RegExp[] = [
  // Explanatory / educational / article headlines starting with questions or prefixes
  /^(?:what does|what do|what is|what are|what will|how to|how do|how does|how can|why do|why does|why is|why are|why you|why we|why become|why choose|can you become|should (?:i|you) become|is .* a good (?:career|choice|job)|which is better|top \d+|\d+ (?:best|key|top|ways|tips|reasons|examples|tools|steps|rules)|guide to|a guide to|complete guide|ultimate guide|tutorial|introduction to|intro to|understanding|explained|overview of|difference between|vs\.? |comparison:)\b/i,

  // Question headlines ending in question mark
  /\?\s*(?:[-|–—].*)?$/,

  // Guide, handbook, roadmap, crash course, syllabus anywhere in title
  /\b(?:guide|handbook|roadmap|cheat sheet|crash course|syllabus|curriculum)\b/i,

  // Explanatory career phrases anywhere in title: "What They Do and How to Become One"
  /\b(?:what they do and how to become one|what they do|how to become one|how to get hired as|how to land a job as|day in the life of|is .* a good career|should (?:i|you) become)\b/i,

  // Career overview, career profile, advice, outlook
  /\b(?:career overview|career profile|career path|job outlook|job profile|career advice|career guide|career exploration|career tips)\b/i,

  // Interview questions, salary guides, sample templates
  /\b(?:interview questions|interview prep|salary guide|average salary|how much does a .* make|job description template|sample job description)\b/i,

  // Educational / blog suffix patterns: "... - 5 Key Examples", "... - Best Practices"
  /\b\d+\s+(?:key examples|best practices|tips and tricks|examples|tools|reasons|steps|ways|rules)\b/i,

  // Product / download / software release pages: "Software Download", "Free Download", "Release Notes"
  /\b(?:software download|free download|download (?:center|page|now|free)|release notes|changelog|installation guide|quick start guide|cheat sheet|getting started)\b/i,

  // Generic single non-job words or company homepages
  /^(?:software download|download|downloads|home|homepage|index|documentation|docs|careers|jobs|welcome|about us|contact us|products?|pricing|features?)$/i
];

// 4. Recognized Profession Job Role Nouns
// A genuine job vacancy MUST have a recognized profession designation
export const VALID_JOB_ROLE_NOUN_REGEX =
  /\b(engineer|engineering|developer|development|architect|programmer|coder|sde|swe|specialist|analyst|scientist|administrator|admin|consultant|technician|officer|executive|intern|internship|trainee|lead|director|manager|teacher|teachers|lecturer|instructor|tutor|educator|faculty|annotator|annotators|annotation|labell?er|labell?ing|trainer|rater|evaluator|reviewer|transcriber|transcriptionist|transcription|moderator|associate|assistant|coordinator|researcher|writer|auditor|representative|expert|professional|apprentice|graduate|mto|operator|linguist|translator|tester|designer|strategist|agent|phd|ph\.d|doctoral|doctorate|predoctoral|studentship|fellowship|scholarship|scholarships)\b/i;

// Bengali-script role nouns (JS \b does not work on Bengali script, so these are matched as substrings)
export const BANGLA_JOB_ROLE_NOUN_REGEX =
  /(শিক্ষক|শিক্ষিকা|প্রভাষক|প্রশিক্ষক|কর্মকর্তা|অফিসার|প্রশিক্ষণার্থী|নির্বাহী|এক্সিকিউটিভ|ইঞ্জিনিয়ার|প্রকৌশলী|প্রোগ্রামার|ডেভেলপার|সহকারী|সহযোগী|বিশ্লেষক|টিউটর|অপারেটর)/;

// Recruitment circulars (common for Bangladeshi bank & institutional hiring) are genuine vacancies
const CIRCULAR_TITLE_REGEX = /\b(job circular|recruitment circular|circular|vacancy announcement|recruitment notice)\b|নিয়োগ বিজ্ঞপ্তি/i;

// Aggregated listing pages: "350+ Junior Python Developer Jobs", "Remote Python Developer Jobs", "Data Engineering Jobs in Dhaka"
const LISTING_PAGE_TITLE_REGEX = /^\s*\d[\d,]*\+?\s+\S.*\bjobs?\b|\bjobs\b/i;

export interface RealJobVerificationResult {
  isValid: boolean;
  reason?: string;
}

export function isNonJobDomain(rawUrl?: string | null, rawCompany?: string | null): boolean {
  const comp = (rawCompany || "").toLowerCase().trim();
  for (const d of NON_JOB_DOMAINS) {
    const domainPrefix = d.split(".")[0];
    if (comp === domainPrefix || comp.includes(d)) {
      return true;
    }
  }

  if (!rawUrl) return false;
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const pathname = u.pathname.toLowerCase();
    for (const d of NON_JOB_DOMAINS) {
      if (d.includes("/")) {
        if (`${host}${pathname}`.includes(d)) return true;
      } else {
        if (host === d || host.endsWith(`.${d}`)) return true;
      }
    }
  } catch {
    const lower = rawUrl.toLowerCase();
    for (const d of NON_JOB_DOMAINS) {
      if (lower.includes(d)) return true;
    }
  }
  return false;
}

export function isActualJobPosting(job: {
  title?: string | null;
  company?: string | null;
  sourceUrl?: string | null;
  description?: string | null;
}): RealJobVerificationResult {
  const title = (job.title || "").trim();
  const url = (job.sourceUrl || "").trim();
  const comp = (job.company || "").trim();
  const desc = (job.description || "").trim().toLowerCase();

  // 1. Reject if domain or company is a known non-job educational/career encyclopedia site
  if (isNonJobDomain(url, comp)) {
    return {
      isValid: false,
      reason: `Source or company is a non-job educational/career encyclopedia platform: "${comp || url}"`
    };
  }

  // 2. Reject if URL points to an article, guide, download, doc, topic, or blog
  if (url && NON_JOB_URL_REGEX.test(url)) {
    return { isValid: false, reason: `URL matches non-job path: "${url}"` };
  }

  // 3. Reject if Title matches an article, tutorial, career guide, or download pattern
  for (const pat of NON_JOB_TITLE_REGEX) {
    if (pat.test(title)) {
      return { isValid: false, reason: `Title matches non-job article pattern: "${title}"` };
    }
  }

  const isCircular = CIRCULAR_TITLE_REGEX.test(title);

  // 4. Reject aggregated listing / search-result pages (unless it is a recruitment circular)
  if (!isCircular && LISTING_PAGE_TITLE_REGEX.test(title)) {
    return { isValid: false, reason: `Title looks like an aggregated job listing page: "${title}"` };
  }

  // 5. Reject if Title does not contain a recognized job role noun
  if (!isCircular && !VALID_JOB_ROLE_NOUN_REGEX.test(title) && !BANGLA_JOB_ROLE_NOUN_REGEX.test(title)) {
    return { isValid: false, reason: `Title lacks recognized professional job role noun: "${title}"` };
  }

  // 6. Description content verification: reject obvious download, documentation, or tutorial text
  if (
    desc.includes("download windows") ||
    desc.includes("download office") ||
    desc.includes("select product version") ||
    desc.includes("create windows 11 installation media") ||
    desc.includes("in this guide, you will learn") ||
    desc.includes("in this article, we will") ||
    desc.includes("what does a data engineer do") ||
    desc.includes("how to become an ai engineer") ||
    (desc.includes("table of contents") &&
      !desc.includes("job description") &&
      !desc.includes("responsibilities") &&
      !desc.includes("requirements"))
  ) {
    return { isValid: false, reason: "Description contains software download, guide, or tutorial text" };
  }

  return { isValid: true };
}
