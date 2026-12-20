import { NextRequest, NextResponse } from "next/server";
import { queryJobs } from "@/server/jobs/job_query";
import { JobDateRange, JobSort } from "@/types/job";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/**
 * GET /api/jobs — filtered, sorted, paginated job search.
 * Query: q, category, countries, remoteType, seniority, source, minMatch, dateRange, sort, resumeId, page, pageSize
 */
async function GET_handler(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const result = await queryJobs({
      q: sp.get("q") || undefined,
      category: sp.get("category") || undefined,
      countries: sp.get("countries") || sp.get("country") || undefined,
      remoteType: sp.get("remoteType") || undefined,
      seniority: sp.get("seniority") || undefined,
      source: sp.get("source") || undefined,
      minMatch: sp.get("minMatch") ? Number(sp.get("minMatch")) : undefined,
      dateRange: (sp.get("dateRange") as JobDateRange) || undefined,
      sort: (sp.get("sort") as JobSort) || undefined,
      resumeId: sp.get("resumeId") || undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/jobs failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch jobs" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
