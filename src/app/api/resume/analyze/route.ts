import { NextRequest, NextResponse } from "next/server";
import { ResumeTarget } from "@/types/resume";
import { analyzeTarget } from "@/server/resume/tailor";
import { ensureCareerProfile } from "@/server/resume/service";
import { recordAnalysis, trackerFor } from "@/server/resume/insights";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/**
 * POST /api/resume/analyze — { target, format }
 *   → { analysis (with fit and requirements), questions, usedAI, analyzedJobId, tracker }
 * Real postings are also saved to the skill-gap tracker.
 */
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const target = body.target as ResumeTarget;
    if (!target?.jobTitle?.trim()) {
      return NextResponse.json({ error: "Enter the role you are targeting." }, { status: 400 });
    }
    const format = body.format === "cv" ? "cv" : "resume";
    const career = await ensureCareerProfile();
    const cleanTarget = { ...target, jobTitle: target.jobTitle.trim() };
    const result = await analyzeTarget(career, cleanTarget, format);
    const recorded = recordAnalysis(cleanTarget, result.analysis, result.usedAI);
    return NextResponse.json({
      ...result,
      analyzedJobId: recorded?.id || null,
      tracker: recorded ? trackerFor(recorded, career) : null,
    });
  } catch (error) {
    console.error("[resume] analyze failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analysis failed" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
