import { NextResponse } from "next/server";
import { runBdGovtLiveScan } from "@/services/bd_govt/bd_govt_fetcher";
import { runExclusive } from "@/server/json-store";
import { sandboxed } from "@/server/sandbox";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

/** POST /api/bd-govt-jobs/scan — crawl live circulars and merge them into the store. */
async function POST_handler() {
  try {
    const result = await runExclusive("govt-scan", runBdGovtLiveScan);
    if (!result) {
      return NextResponse.json({ success: false, error: "A scan is already running" }, { status: 409 });
    }
    return NextResponse.json({ success: true, newCount: result.newCount, totalCount: result.totalCount });
  } catch (err) {
    console.error("[bd-govt-jobs] scan failed", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to scan live circulars" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
