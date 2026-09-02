import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredJobs } from "@/lib/storage";
import { runJobDiscovery } from "@/services/jobs/fetcher";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = body.query || undefined;
    const countries = Array.isArray(body.countries)
      ? body.countries
      : body.country ? [body.country] : undefined;
    const limit = Math.max(body.limit || 60, 60); // minimum 60 for full pagination

    const profile = await getStoredProfile();

    // FRESH DISCOVERY: Always start from scratch — clear stale uncached data
    // Never merge old discovery results, only saved jobs persist
    const discovery = await runJobDiscovery({
      query,
      countries,
      limitPerSource: limit,
      existingJobs: [], // Fresh real-time search from internet, no stale cache
      profile
    });

    // Overwrite entire stored job list with fresh results
    await saveStoredJobs(discovery.jobs);

    return NextResponse.json({
      success: true,
      discoveredCount: discovery.count,
      activeSources: discovery.sources,
      sourceBreakdown: discovery.sourceBreakdown || {},
      jobs: discovery.jobs
    });
  } catch (error: any) {
    console.error("Discovery error:", error);
    return NextResponse.json({ error: error.message || "Failed to run job discovery" }, { status: 500 });
  }
}
