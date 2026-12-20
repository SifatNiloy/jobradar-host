import { NextRequest, NextResponse } from "next/server";
import { getStoredSources, saveStoredSources } from "@/lib/storage";
import { JobSourceConfig } from "@/types/sources";
import { sandboxed } from "@/server/sandbox";

async function GET_handler() {
  try {
    const sources = await getStoredSources();
    return NextResponse.json({ sources });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch sources" }, { status: 500 });
  }
}

async function POST_handler(req: NextRequest) {
  try {
    const body = (await req.json()) as JobSourceConfig[];
    if (!Array.isArray(body)) {
      return NextResponse.json({ error: "Expected an array of sources" }, { status: 400 });
    }

    const saved = await saveStoredSources(body);
    return NextResponse.json({ success: true, sources: saved });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update sources" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
