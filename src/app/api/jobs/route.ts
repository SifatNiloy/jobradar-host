import { NextRequest, NextResponse } from "next/server";
import { getStoredJobs, getSavedJobEntries } from "@/lib/storage";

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
}): boolean {
  const country = (job.country || "").toLowerCase().trim();
  const location = (job.location || "").toLowerCase().trim();
  const description = (job.description || "").toLowerCase();
  const remoteType = normalizedRemoteType(job.remoteType);

  const isBangladeshLocation =
    country.includes("bangladesh") ||
    location.includes("bangladesh") ||
    location.includes("dhaka") ||
    location.includes("chittagong") ||
    location.includes("sylhet");

  if (isBangladeshLocation) return true;
  if (remoteType !== "remote") return false;

  // A remote role is safe for this filter only when the source does not
  // restrict applicants to another country or region. Do not treat a role
  // marked merely "remote" as worldwide: e.g. "Europe" may mean EU-only.
  const hasRestrictedLocation = Boolean(location) &&
    !location.includes("remote") &&
    !location.includes("worldwide") &&
    !location.includes("anywhere") &&
    !location.includes("global");

  if (hasRestrictedLocation) return false;

  return (
    country.includes("remote") ||
    country.includes("worldwide") ||
    country.includes("global") ||
    location === "" ||
    location === "n/a" ||
    /\b(worldwide|anywhere|global|work from anywhere|open to all locations)\b/.test(description)
  );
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
    // By default, only show jobs with some skill relevance (skillScore > 0)
    // User can override with minMatch=0 to see all jobs
    const showAllSkills = searchParams.get("minMatch") === "0";

    const allJobs = await getStoredJobs();
    const savedEntries = await getSavedJobEntries();
    const now = Date.now();

    // 0. Filter out closed, expired, or >60 days old jobs
    const activeValidJobs = allJobs.filter((j) => {
      const fullText = `${j.title} ${j.company} ${j.description}`.toLowerCase();
      if (CLOSED_PHRASES.some((phrase) => fullText.includes(phrase))) {
        return false;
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
    // IMPORTANT: Bangladesh targeting is location-aware. It includes jobs in
    // Bangladesh plus unrestricted remote roles, not foreign office roles.
    if (countriesParam && countriesParam !== "all") {
      const selectedCountries = countriesParam
        .split(",")
        .map((c) => c.toLowerCase().trim())
        .filter(Boolean);

      if (selectedCountries.length > 0) {
        const includesBangladesh = selectedCountries.includes("bangladesh") || selectedCountries.includes("bd");
        const includesWorldwide = selectedCountries.includes("worldwide") || selectedCountries.includes("remote");

        filtered = filtered.filter((j) => {
          const jobCountry = (j.country || "").toLowerCase();
          const jobLocation = (j.location || "").toLowerCase();
          const isRemoteJob =
            normalizedRemoteType(j.remoteType) === "remote" ||
            jobCountry.includes("remote") ||
            jobCountry.includes("worldwide") ||
            jobLocation.includes("worldwide") ||
            jobLocation.includes("remote") ||
            jobLocation.includes("anywhere") ||
            jobLocation === "" ||
            jobLocation === "n/a";

          // Bangladesh targeting is strict: include BD roles and only
          // unrestricted remote roles that can actually be worked from BD.
          if (includesBangladesh) {
            return isBangladeshEligibleJob(j);
          }

          // Worldwide / Remote only mode
          if (includesWorldwide) {
            return isRemoteJob;
          }

          // Specific country matching
          return selectedCountries.some((target) => {
            if (target === "usa" || target === "united states" || target === "us") {
              return (
                jobCountry.includes("usa") ||
                jobCountry.includes("united states") ||
                jobLocation.includes("united states") ||
                jobLocation.includes("usa") ||
                isRemoteJob
              );
            }
            if (target === "uk" || target === "united kingdom") {
              return (
                jobCountry.includes("uk") ||
                jobCountry.includes("united kingdom") ||
                jobLocation.includes("london") ||
                jobLocation.includes("united kingdom") ||
                isRemoteJob
              );
            }
            if (target === "germany") {
              return (
                jobCountry.includes("germany") ||
                jobLocation.includes("germany") ||
                jobLocation.includes("berlin") ||
                jobLocation.includes("munich") ||
                isRemoteJob
              );
            }
            if (target === "india") {
              return (
                jobCountry.includes("india") ||
                jobLocation.includes("india") ||
                jobLocation.includes("bangalore") ||
                jobLocation.includes("delhi") ||
                isRemoteJob
              );
            }
            if (target === "canada") {
              return (
                jobCountry.includes("canada") ||
                jobLocation.includes("canada") ||
                jobLocation.includes("toronto") ||
                jobLocation.includes("vancouver") ||
                isRemoteJob
              );
            }
            if (target === "australia") {
              return (
                jobCountry.includes("australia") ||
                jobLocation.includes("australia") ||
                jobLocation.includes("sydney") ||
                jobLocation.includes("melbourne") ||
                isRemoteJob
              );
            }
            return jobCountry.includes(target) || jobLocation.includes(target) || isRemoteJob;
          });
        });
      }
    }

    // 3. Filter by remote arrangement
    if (remoteType && remoteType !== "all") {
      filtered = filtered.filter((j) => j.remoteType === remoteType);
    }

    // 4. Filter by seniority
    if (seniority && seniority !== "all") {
      filtered = filtered.filter((j) => j.seniorityLevel === seniority);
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
        const fullText = `${j.title} ${j.company} ${j.description} ${j.requiredSkills.join(" ")} ${j.preferredSkills.join(" ")}`.toLowerCase();
        if (category === "mern") {
          return (
            fullText.includes("react") ||
            fullText.includes("next.js") ||
            fullText.includes("nextjs") ||
            fullText.includes("node") ||
            fullText.includes("mongodb") ||
            fullText.includes("express") ||
            fullText.includes("mern")
          );
        }
        if (category === "ml_ai") {
          return (
            fullText.includes("machine learning") ||
            fullText.includes("artificial intelligence") ||
            fullText.includes("ai ") ||
            fullText.includes("ml ") ||
            fullText.includes("pytorch") ||
            fullText.includes("tensorflow") ||
            fullText.includes("llm") ||
            fullText.includes("data science") ||
            fullText.includes("nlp") ||
            fullText.includes("deep learning")
          );
        }
        if (category === "python") {
          return (
            fullText.includes("python") ||
            fullText.includes("django") ||
            fullText.includes("fastapi") ||
            fullText.includes("flask")
          );
        }
        if (category === "data_annotation") {
          return (
            fullText.includes("annotation") ||
            fullText.includes("data entry") ||
            fullText.includes("data label") ||
            fullText.includes("transcription") ||
            fullText.includes("evaluator") ||
            fullText.includes("content moderator") ||
            fullText.includes("rater") ||
            fullText.includes("qa") ||
            fullText.includes("support")
          );
        }
        if (category === "internship") {
          return (
            j.employmentType === "internship" ||
            j.seniorityLevel === "intern" ||
            fullText.includes("intern") ||
            fullText.includes("internship") ||
            fullText.includes("trainee") ||
            fullText.includes("junior") ||
            fullText.includes("fresher") ||
            fullText.includes("entry level") ||
            fullText.includes("graduate")
          );
        }
        if (category === "swe") {
          return (
            fullText.includes("software engineer") ||
            fullText.includes("developer") ||
            fullText.includes("full stack") ||
            fullText.includes("frontend") ||
            fullText.includes("backend")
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
