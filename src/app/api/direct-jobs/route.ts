import { NextRequest, NextResponse } from "next/server";
import { getStoredDirectJobs } from "@/lib/direct_jobs_storage";
import { DirectJob, DirectJobCategory, DirectSourceType, TeachingMedium, TeachingLevel } from "@/types/direct_job";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") as DirectJobCategory | null;
    const sourceType = searchParams.get("sourceType") as DirectSourceType | null;
    const teachingMedium = searchParams.get("teachingMedium") as TeachingMedium | null;
    const teachingLevel = searchParams.get("teachingLevel") as TeachingLevel | null;
    const maxDaysAgoParam = searchParams.get("maxDaysAgo");
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const sort = searchParams.get("sort") || "suitability";

    let jobs: DirectJob[] = await getStoredDirectJobs();

    // Strict Filter 1: Maximum 5 days old constraint
    const maxAllowedDays = maxDaysAgoParam ? Math.min(parseInt(maxDaysAgoParam, 10), 5) : 5;
    jobs = jobs.filter((j) => (j.postedDaysAgo ?? 0) <= maxAllowedDays);

    // Filter 2: Category
    if (category && category !== "all") {
      jobs = jobs.filter((j) => j.category === category);
    }

    // Filter 3: Source Type
    if (sourceType && sourceType !== ("all" as any)) {
      jobs = jobs.filter((j) => j.sourceType === sourceType);
    }

    // Filter 4: Teaching Medium (Bangla Medium, English Medium, English Version)
    if (teachingMedium && teachingMedium !== "all") {
      jobs = jobs.filter((j) => {
        if (!j.teachingMedium) return false;
        if (teachingMedium === "bangla_medium") {
          return j.teachingMedium === "bangla_medium";
        }
        if (teachingMedium === "english_medium") {
          return j.teachingMedium === "english_medium";
        }
        if (teachingMedium === "english_version") {
          return j.teachingMedium === "english_version";
        }
        return j.teachingMedium === teachingMedium;
      });
    }

    // Filter 5: Teaching Level (College, School, University, EdTech)
    if (teachingLevel && teachingLevel !== "all") {
      jobs = jobs.filter((j) => j.teachingLevel === teachingLevel);
    }

    // Filter 6: Keyword Search
    if (q) {
      jobs = jobs.filter((j) => {
        const full = `${j.title} ${j.company} ${j.postSnippet} ${j.howToApply} ${j.location} ${j.teachingMedium || ""} ${j.teachingLevel || ""} ${j.subject || ""} ${(j.tags || []).join(" ")}`.toLowerCase();
        return full.includes(q);
      });
    }

    // Sorting
    if (sort === "newest") {
      jobs.sort((a, b) => (a.postedDaysAgo ?? 0) - (b.postedDaysAgo ?? 0));
    } else {
      // Default: suitability desc, then newest
      jobs.sort((a, b) => (b.suitabilityScore ?? 0) - (a.suitabilityScore ?? 0) || (a.postedDaysAgo ?? 0) - (b.postedDaysAgo ?? 0));
    }

    // Get all stored jobs (unfiltered by category) to compute overarching category stats
    const allStored = await getStoredDirectJobs();
    const freshAll = allStored.filter((j) => (j.postedDaysAgo ?? 0) <= maxAllowedDays);

    // Stats breakdown for frontend indicators
    const stats = {
      total: jobs.length,
      facebookPosts: jobs.filter((j) => j.sourceType === "facebook_group" || j.sourceType === "facebook_page").length,
      linkedinPosts: jobs.filter((j) => j.sourceType === "linkedin_post").length,
      portalPosts: jobs.filter((j) => j.sourceType === "direct_portal").length,
      teachingJobs: freshAll.filter((j) => j.category === "teaching_academic").length,
      banglaMediumCount: freshAll.filter((j) => j.teachingMedium === "bangla_medium").length,
      englishMediumCount: freshAll.filter((j) => j.teachingMedium === "english_medium").length,
      englishVersionCount: freshAll.filter((j) => j.teachingMedium === "english_version").length,
      schoolCollegeCount: freshAll.filter((j) => j.teachingLevel === "college" || j.teachingLevel === "school").length,
      itJobs: freshAll.filter((j) => j.category === "it_software").length,
      bankJobs: freshAll.filter((j) => j.category === "banking_finance").length,
      commsJobs: freshAll.filter((j) => j.category === "communication_pr").length,
      freshToday: jobs.filter((j) => (j.postedDaysAgo ?? 0) === 0).length,
    };

    return NextResponse.json({
      success: true,
      jobs,
      total: jobs.length,
      stats,
    });
  } catch (error) {
    console.error("[API_DIRECT_JOBS_GET_ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Failed to retrieve direct BD jobs" },
      { status: 500 }
    );
  }
}

