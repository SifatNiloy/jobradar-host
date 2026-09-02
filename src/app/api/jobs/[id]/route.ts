import { NextRequest, NextResponse } from "next/server";
import { getStoredJobs, getStoredProfile, getSavedJobEntries } from "@/lib/storage";
import { computeJobMatch } from "@/services/ai/scorer";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const allJobs = await getStoredJobs();
    const job = allJobs.find((j) => j.id === id);

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const profile = await getStoredProfile();
    const savedEntries = await getSavedJobEntries();

    // Recompute or enhance match if needed
    const match = job.match || (await computeJobMatch(job, profile));

    return NextResponse.json({
      job: {
        ...job,
        match,
        savedStatus: savedEntries[job.id]?.status || null,
        savedNotes: savedEntries[job.id]?.notes || null
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch job" }, { status: 500 });
  }
}
