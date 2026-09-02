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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase().trim() || "";
    const remoteType = searchParams.get("remoteType");
    const countriesParam = searchParams.get("countries") || searchParams.get("country") || "";
    const seniority = searchParams.get("seniority");
    const minMatch = searchParams.get("minMatch") ? Number(searchParams.get("minMatch")) : 0;
    const dateRange = searchParams.get("dateRange") || "all";
    const sort = searchParams.get("sort") || "best_match";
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
    // IMPORTANT: Country filter means "jobs this person (from that country) can apply to"
    // So Bangladesh filter = jobs physically IN Bangladesh + all remote/worldwide jobs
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
            j.remoteType === "remote" ||
            jobCountry.includes("remote") ||
            jobCountry.includes("worldwide") ||
            jobLocation.includes("worldwide") ||
            jobLocation.includes("remote") ||
            jobLocation.includes("anywhere") ||
            jobLocation === "" ||
            jobLocation === "n/a";

          // If Bangladesh is selected: show BD-based jobs + all remote/worldwide jobs
          // (since remote jobs accept applicants from Bangladesh)
          if (includesBangladesh) {
            const isBdJob =
              jobCountry.includes("bangladesh") ||
              jobLocation.includes("bangladesh") ||
              jobLocation.includes("dhaka") ||
              jobLocation.includes("chittagong") ||
              jobLocation.includes("sylhet") ||
              j.sourceName?.toLowerCase().includes("bdjobs") ||
              j.sourceName?.toLowerCase().includes("careerjet bd") ||
              j.sourceName?.toLowerCase().includes("bd tech");
            return isBdJob || isRemoteJob;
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

    // 6. Filter by date range
    if (dateRange && dateRange !== "all") {
      const hoursMap: Record<string, number> = {
        "24h": 24,
        "7d": 168,
        "30d": 720
      };
      const rangeMs = (hoursMap[dateRange] || 720) * 60 * 60 * 1000;
      filtered = filtered.filter((j) => {
        const postedMs = new Date(j.postedAt).getTime();
        return !isNaN(postedMs) && now - postedMs <= rangeMs;
      });
    }

    // 7. Sort: Default is newest first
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
