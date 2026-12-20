import { NextResponse } from "next/server";
import { getAIStatus } from "@/services/ai/status";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

async function GET_handler() {
  try {
    const status = await getAIStatus();
    return NextResponse.json(status);
  } catch {
    return NextResponse.json(
      {
        provider: "heuristic",
        providerName: "Rule-Based Matcher",
        model: "deterministic-6-factor",
        displayName: "Offline Heuristic Engine",
        badgeText: "Rule-Based (Offline)",
        isLocal: true,
        status: "fallback",
        description: "Error checking AI status",
        checkedAt: new Date().toISOString()
      },
      { status: 200 }
    );
  }
}

export const GET = sandboxed(GET_handler);
