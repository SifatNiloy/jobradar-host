import { NextRequest, NextResponse } from "next/server";
import { getJobById } from "@/server/jobs/job_query";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

async function GET_handler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const job = await getJobById(decodeURIComponent(id));
    if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to fetch job" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
