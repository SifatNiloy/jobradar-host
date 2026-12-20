import { NextRequest, NextResponse } from "next/server";
import { getSavedEntriesSnapshot, updateSavedJobStatus } from "@/lib/storage";
import { getJobsByIds } from "@/server/jobs/job_query";
import { SavedStatus } from "@/types/job";
import { decodeHtmlEntities } from "@/lib/utils";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

const STATUSES: SavedStatus[] = ["SAVED", "INTERESTED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];

/** GET /api/saved — every tracked job with its status and notes, most recently updated first. */
async function GET_handler() {
  try {
    const entries = getSavedEntriesSnapshot().value;
    const jobs = new Map(getJobsByIds(Object.keys(entries)).map((j) => [j.id, j]));

    const saved = Object.values(entries)
      .map((entry) => {
        const job = jobs.get(entry.jobId);
        if (!job) return null;
        return {
          ...entry,
          job: {
            ...job,
            title: decodeHtmlEntities(job.title),
            company: decodeHtmlEntities(job.company),
            savedStatus: entry.status,
            savedNotes: entry.notes || null,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const missing = Object.keys(entries).length - saved.length;
    return NextResponse.json({ saved, entries, missing });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch saved jobs" }, { status: 500 });
  }
}

/** POST /api/saved — { jobId, status | null, notes? }. A null status removes the job from the tracker. */
async function POST_handler(req: NextRequest) {
  try {
    const { jobId, status, notes } = await req.json();
    if (!jobId || typeof jobId !== "string") {
      return NextResponse.json({ error: "jobId is required" }, { status: 400 });
    }
    if (status !== null && !STATUSES.includes(status)) {
      return NextResponse.json({ error: `status must be one of ${STATUSES.join(", ")} or null` }, { status: 400 });
    }
    const entries = await updateSavedJobStatus(jobId, status, typeof notes === "string" ? notes : undefined);
    return NextResponse.json({ success: true, entry: entries[jobId] || null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to update saved job" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
