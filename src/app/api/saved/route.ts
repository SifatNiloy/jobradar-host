import { NextRequest, NextResponse } from "next/server";
import { getSavedJobEntries, updateSavedJobStatus, getStoredJobs } from "@/lib/storage";
import { SavedStatus } from "@/types/job";

export async function GET() {
  try {
    const savedEntries = await getSavedJobEntries();
    const allJobs = await getStoredJobs();

    const savedJobsWithData = Object.values(savedEntries).map((entry) => {
      const job = allJobs.find((j) => j.id === entry.jobId);
      return {
        ...entry,
        job: job || null
      };
    }).filter((item) => item.job !== null);

    return NextResponse.json({
      saved: savedJobsWithData,
      entries: savedEntries
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch saved jobs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { jobId, status, notes } = body;

    if (!jobId) {
      return NextResponse.json({ error: "jobId is required" }, { status: 400 });
    }

    const updated = await updateSavedJobStatus(jobId, status as SavedStatus | null, notes);
    return NextResponse.json({ success: true, entries: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update saved job" }, { status: 500 });
  }
}
