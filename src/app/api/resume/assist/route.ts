import { NextRequest, NextResponse } from "next/server";
import { AssistAction, ResumeDocument } from "@/types/resume";
import { runAssist } from "@/server/resume/assist";
import { getCareerProfile } from "@/server/resume/store";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ACTIONS: AssistAction[] = ["improve", "quantify", "shorten", "expand", "keywords", "summary", "bullets", "cover_letter"];

/**
 * POST /api/resume/assist
 * { action, text?, entry?, document?, instructions? } → { suggestions: string[], usedAI }
 */
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    if (!ACTIONS.includes(body.action)) return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    const result = await runAssist({
      action: body.action,
      text: typeof body.text === "string" ? body.text.slice(0, 2000) : undefined,
      entry: body.entry,
      document: (body.document as ResumeDocument) || null,
      career: getCareerProfile(),
      instructions: typeof body.instructions === "string" ? body.instructions.slice(0, 500) : undefined,
    });
    if (result.suggestions.length === 0) {
      return NextResponse.json(
        { error: "The AI could not produce a suggestion. Check that a Gemini API key is configured, then try again.", ...result },
        { status: 503 }
      );
    }
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Assist failed" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
