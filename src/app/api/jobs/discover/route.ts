import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, getStoredJobs, saveStoredJobs } from "@/lib/storage";
import { runJobDiscovery } from "@/services/jobs/fetcher";

// Allow exhaustive background scraping up to 300 seconds (5 minutes) without timeout
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = body.query || undefined;
    const category = body.category || body.track || undefined;
    const countries = Array.isArray(body.countries)
      ? body.countries
      : body.country ? [body.country] : undefined;
    const limit = Math.max(body.limit || 60, 60);

    const profile = await getStoredProfile();
    // PERMANENT LOCAL LAKE: Always preserve all previously found jobs; never wipe anything
    const existingJobs = await getStoredJobs();

    const discovery = await runJobDiscovery({
      query,
      category,
      track: category,
      countries,
      limitPerSource: limit,
      existingJobs, // Merges and accumulates with airtight deduplication
      profile
    });

    // Save the merged, accumulated, deduplicated job lake
    await saveStoredJobs(discovery.masterLake || discovery.jobs);

    return NextResponse.json({
      success: true,
      discoveredCount: discovery.newDiscoveredCount !== undefined ? discovery.newDiscoveredCount : discovery.count,
      totalInTrack: discovery.jobs.length,
      activeSources: discovery.sources,
      sourceBreakdown: discovery.sourceBreakdown || {},
      jobs: discovery.jobs
    });
  } catch (error: any) {
    console.error("Discovery error:", error);
    return NextResponse.json({ error: error.message || "Failed to run job discovery" }, { status: 500 });
  }
}
