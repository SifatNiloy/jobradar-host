import { NextRequest, NextResponse } from "next/server";
import { isProjectKind } from "@/lib/resume/projects";
import { moveLinkToProject } from "@/server/resume/store";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

/**
 * POST /api/resume/links/move — takes a link out of the header and puts it on a project, in the
 * career profile and every resume. Body: { url, kind: "workprojects" | "projects", organization? }
 */
async function POST_handler(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? body.url : "";
  const kind = String(body?.kind || "");
  if (!url || !isProjectKind(kind)) return NextResponse.json({ error: "A link and a project type are required." }, { status: 400 });
  const organization = typeof body.organization === "string" ? body.organization.trim().slice(0, 200) : undefined;

  const result = moveLinkToProject(url, kind, organization);
  if (!result.moved) return NextResponse.json({ error: "That link is no longer in a header." }, { status: 404 });
  const career = result.career && { ...result.career, sources: result.career.sources.map((s) => ({ ...s, text: undefined })) };
  return NextResponse.json({ career, documentsUpdated: result.documentsUpdated });
}

export const POST = sandboxed(POST_handler);
