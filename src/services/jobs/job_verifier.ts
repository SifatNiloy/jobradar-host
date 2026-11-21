/**
 * Strict validator to guarantee discovered items are GENUINE JOB VACANCIES,
 * preventing educational articles, blogs, software download links, documentation,
 * or marketing pages from ever entering the JobRadar candidate pool or alerts.
 */

// 1. Non-Job URL Paths (Reject educational articles, guides, software downloads, documentation)
export const NON_JOB_URL_REGEX =
  /(?:^|\/|\.)(?:guides?|blogs?|articles?|news|press-releases?|downloads?|software-download|docs?|documentation|tutorials?|learn|resources?|features?|pricing|products?|case-stud(?:y|ies)|webinars?|events?|templates?|community|help|support|faq|knowledge-base)(?:\/|$|\?|#)/i;

// 2. Non-Job Title Patterns (Articles, questions, listicles, downloads, release notes)
export const NON_JOB_TITLE_REGEX: RegExp[] = [
  // Explanatory / educational / article headlines: "What is Backend Development", "How to become..."
  /^(?:what is|what are|how to|how do|why you|why we|top \d+|\d+ (?:best|key|top|ways|tips|reasons|examples|tools|steps|rules)|guide to|a guide to|complete guide|ultimate guide|tutorial|introduction to|intro to|understanding|explained|overview of|difference between|vs\.? |comparison:)\b/i,
  // Educational / blog suffix patterns: "... - 5 Key Examples", "... - Best Practices"
  /\b\d+\s+(?:key examples|best practices|tips and tricks|examples|tools|reasons|steps|ways|rules)\b/i,
  // Product / download / software release pages: "Software Download", "Free Download", "Release Notes"
  /\b(?:software download|free download|download (?:center|page|now|free)|release notes|changelog|installation guide|quick start guide|cheat sheet|getting started)\b/i,
  // Generic single non-job words or company homepages
  /^(?:software download|download|downloads|home|homepage|index|documentation|docs|careers|jobs|welcome|about us|contact us|products?|pricing|features?)$/i
];

// 3. Recognized Tech Profession Job Role Nouns
// A genuine tech job vacancy MUST have a recognized profession designation
export const VALID_JOB_ROLE_NOUN_REGEX =
  /\b(engineer|engineering|developer|development|architect|programmer|coder|sde|swe|specialist|analyst|scientist|administrator|admin|consultant|technician|officer|executive|intern|internship|trainee|lead|director|manager)\b/i;

export interface RealJobVerificationResult {
  isValid: boolean;
  reason?: string;
}

export function isActualJobPosting(job: {
  title?: string | null;
  company?: string | null;
  sourceUrl?: string | null;
  description?: string | null;
}): RealJobVerificationResult {
  const title = (job.title || "").trim();
  const url = (job.sourceUrl || "").trim();
  const desc = (job.description || "").trim().toLowerCase();

  // 1. Reject if URL points to an article, guide, download, doc, or blog
  if (url && NON_JOB_URL_REGEX.test(url)) {
    return { isValid: false, reason: `URL matches non-job path: "${url}"` };
  }

  // 2. Reject if Title matches an article, tutorial, or download pattern
  for (const pat of NON_JOB_TITLE_REGEX) {
    if (pat.test(title)) {
      return { isValid: false, reason: `Title matches non-job article pattern: "${title}"` };
    }
  }

  // 3. Reject if Title does not contain a recognized job role noun
  if (!VALID_JOB_ROLE_NOUN_REGEX.test(title)) {
    return { isValid: false, reason: `Title lacks recognized professional job role noun: "${title}"` };
  }

  // 4. Description content verification: reject obvious download or documentation text
  if (
    desc.includes("download windows") ||
    desc.includes("download office") ||
    desc.includes("select product version") ||
    desc.includes("create windows 11 installation media") ||
    (desc.includes("table of contents") &&
      !desc.includes("job description") &&
      !desc.includes("responsibilities") &&
      !desc.includes("requirements"))
  ) {
    return { isValid: false, reason: "Description contains software download or documentation text" };
  }

  return { isValid: true };
}
