import { NextRequest, NextResponse } from "next/server";
import { deleteResumeDocument, getResumeDocument, saveResumeDocument } from "@/server/resume/store";
import { rememberLinks, sanitizeDocument } from "@/server/resume/service";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function GET_handler(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const doc = getResumeDocument(id);
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json({ document: doc });
}

/** PUT — save editor changes (autosave). */
async function PUT_handler(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const existing = getResumeDocument(id);
  if (!existing) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  try {
    const body = await req.json();
    const saved = saveResumeDocument(sanitizeDocument(body, existing));
    // New or edited addresses are remembered and reused by the career profile and other documents.
    rememberLinks(existing, saved);
    return NextResponse.json({ document: saved });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid document" }, { status: 400 });
  }
}

async function DELETE_handler(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const removed = deleteResumeDocument(id);
  return removed ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Document not found" }, { status: 404 });
}

export const GET = sandboxed(GET_handler);
export const PUT = sandboxed(PUT_handler);
export const DELETE = sandboxed(DELETE_handler);
