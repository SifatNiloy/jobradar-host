import { NextResponse } from "next/server";
import { getAIStatus } from "@/services/ai/status";

export const dynamic = "force-dynamic";

export async function GET() {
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
