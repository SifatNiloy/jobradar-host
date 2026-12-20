import { NextRequest, NextResponse } from "next/server";
import { getResumeDocument, listResumeSummaries, saveResumeDocument } from "@/server/resume/store";
import { ensureCareerProfile, newDocumentShell, sanitizeDesign } from "@/server/resume/service";
import { assembleSections, withCvDetails } from "@/lib/resume/assemble";
import { defaultTemplate } from "@/lib/resume/templates";
import { newId } from "@/lib/resume/text";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/** GET /api/resume/documents — summaries of every saved resume / CV. */
async function GET_handler() {
  return NextResponse.json({ documents: listResumeSummaries() });
}

/**
 * POST /api/resume/documents
 *   { action: "duplicate", sourceId }                     copy an existing document
 *   { action: "from-profile", format, template, title }   untailored document from the career profile
 */
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "duplicate") {
      const source = getResumeDocument(String(body.sourceId || ""));
      if (!source) return NextResponse.json({ error: "Document not found" }, { status: 404 });
      const now = new Date().toISOString();
      const copy = { ...structuredClone(source), id: newId("res"), name: `${source.name} (copy)`, createdAt: now, updatedAt: now };
      saveResumeDocument(copy);
      return NextResponse.json({ document: copy });
    }

    const format = body.format === "cv" ? "cv" : "resume";
    const template = body.template || defaultTemplate(format);
    const career = await ensureCareerProfile();
    const doc = newDocumentShell({
      format,
      target: { jobTitle: String(body.title || career.basics.headline || "General").slice(0, 160) },
      basics: structuredClone(career.basics),
      sections: format === "cv" ? withCvDetails(assembleSections(career, { format, templateId: template })) : assembleSections(career, { format, templateId: template }),
      design: sanitizeDesign({ template, showPhoto: format === "cv" ? true : undefined }, template),
      generatedBy: "blank",
    });
    saveResumeDocument(doc);
    return NextResponse.json({ document: doc });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create document" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
