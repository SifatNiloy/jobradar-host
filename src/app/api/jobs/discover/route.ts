import { NextRequest, NextResponse } from "next/server";
import { getDiscoveryState, startDiscovery } from "@/server/jobs/discovery_runner";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/** GET /api/jobs/discover — state of the current or last discovery scan. */
async function GET_handler() {
  return NextResponse.json(getDiscoveryState());
}

/**
 * POST /api/jobs/discover — start a background scan.
 * Body: { countries?: string[], category?: string, query?: string }
 * Responds immediately; poll GET until `running` is false.
 */
async function POST_handler(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const countries =
    Array.isArray(body.countries) && body.countries.length > 0 ? body.countries.map(String) : ["Bangladesh", "Worldwide"];
  const { started, state } = startDiscovery({
    countries,
    category: typeof body.category === "string" ? body.category : "my_skills",
    query: typeof body.query === "string" && body.query.trim() ? body.query.trim() : undefined,
  });
  return NextResponse.json({ started, ...state }, { status: started ? 202 : 409 });
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
