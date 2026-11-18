import { NextRequest, NextResponse } from "next/server";
import { runBdGovtLiveScan } from "@/services/bd_govt/bd_govt_fetcher";

export const maxDuration = 120; // 2 minutes for deep live circular crawl
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest) {
  try {
    const result = await runBdGovtLiveScan();
    return NextResponse.json({
      success: true,
      newCount: result.newCount,
      totalCount: result.totalCount,
      jobs: result.jobs
    });
  } catch (err: any) {
    console.error("[BD Govt Scan API] Error:", err);
    return NextResponse.json({ error: err.message || "Failed to scan live circulars" }, { status: 500 });
  }
}

