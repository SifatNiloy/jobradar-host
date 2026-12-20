import { NextRequest, NextResponse } from "next/server";
import { getResumeDocument } from "@/server/resume/store";
import { renderResumeDocx } from "@/server/resume/docx";
import { fileSafeName, resumeToPlainText } from "@/lib/resume/text";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/** GET /api/resume/documents/:id/export?format=docx|txt|json */
async function GET_handler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = getResumeDocument(id);
  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  const format = req.nextUrl.searchParams.get("format") || "docx";
  const base = fileSafeName(`${doc.basics.name || "Resume"} ${doc.target.jobTitle} ${doc.format === "cv" ? "CV" : "Resume"}`);
  const disposition = (ext: string) => `attachment; filename="${base}.${ext}"`;

  if (format === "txt") {
    return new NextResponse(resumeToPlainText(doc), {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": disposition("txt") },
    });
  }
  if (format === "json") {
    return new NextResponse(JSON.stringify(doc, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": disposition("json") },
    });
  }

  const buffer = await renderResumeDocx(doc);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": disposition("docx"),
    },
  });
}

export const GET = sandboxed(GET_handler);
