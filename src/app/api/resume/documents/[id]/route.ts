import { NextRequest, NextResponse } from "next/server";
import { deleteResumeDocument, getResumeDocument, saveResumeDocument } from "@/server/resume/store";
import { rememberLinks, sanitizeDocument } from "@/server/resume/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const doc = getResumeDocument(id);
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  return NextResponse.json({ document: doc });
}

/** PUT — save editor changes (autosave). */
export async function PUT(req: NextRequest, { params }: Ctx) {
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

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const removed = deleteResumeDocument(id);
  return removed ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Document not found" }, { status: 404 });
}
