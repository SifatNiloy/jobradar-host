import { NextRequest, NextResponse } from "next/server";
import { ResumeTarget } from "@/types/resume";
import { analyzeTarget } from "@/server/resume/tailor";
import { ensureCareerProfile } from "@/server/resume/service";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/** POST /api/resume/analyze — { target, format } → { analysis, questions, usedAI } */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const target = body.target as ResumeTarget;
    if (!target?.jobTitle?.trim()) {
      return NextResponse.json({ error: "Enter the role you are targeting." }, { status: 400 });
    }
    const format = body.format === "cv" ? "cv" : "resume";
    const career = await ensureCareerProfile();
    const result = await analyzeTarget(career, { ...target, jobTitle: target.jobTitle.trim() }, format);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[resume] analyze failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analysis failed" }, { status: 500 });
  }
}
