import { NextRequest, NextResponse } from "next/server";
import { RequirementType, SkillStatus } from "@/types/resume";
import { isGeminiAvailable } from "@/services/ai/gemini";
import { getCareerProfile, saveCareerProfile } from "@/server/resume/store";
import {
  addSkillToProfile,
  generatePlan,
  getAnalyzedJob,
  getInsights,
  removeAnalyzedJob,
  setSkillStatus,
} from "@/server/resume/insights";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

/**
 * GET /api/resume/insights            aggregated skill gaps across every analyzed job
 * GET /api/resume/insights?job=<id>   one analyzed job, with its description (to start a resume from it)
 */
async function GET_handler(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("job");
  if (id) {
    const job = getAnalyzedJob(id);
    return job ? NextResponse.json({ job }) : NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  return NextResponse.json({ insights: getInsights(getCareerProfile()), aiAvailable: isGeminiAvailable() });
}

/**
 * POST /api/resume/insights
 *   { action: "status", key, status: "learning" | "ignored" | null }
 *   { action: "have", skill, type }   add the skill to the career profile
 *   { action: "remove", id }          forget an analyzed job
 *   { action: "plan" }                write a learning plan with AI
 */
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    switch (body.action) {
      case "status": {
        const status = body.status === "learning" || body.status === "ignored" ? (body.status as SkillStatus) : null;
        setSkillStatus(String(body.key || ""), status);
        break;
      }
      case "have": {
        const career = getCareerProfile();
        if (!career) return NextResponse.json({ error: "Set up your career profile first." }, { status: 400 });
        const type: RequirementType = ["hard", "soft", "qualification"].includes(body.type) ? body.type : "hard";
        const skill = String(body.skill || "").trim().slice(0, 60);
        if (!skill) return NextResponse.json({ error: "Missing skill" }, { status: 400 });
        saveCareerProfile(addSkillToProfile(career, skill, type));
        break;
      }
      case "remove":
        removeAnalyzedJob(String(body.id || ""));
        break;
      case "plan": {
        const insights = await generatePlan(getCareerProfile());
        if (!insights) return NextResponse.json({ error: "The AI is unavailable right now. Try again in a minute." }, { status: 503 });
        return NextResponse.json({ insights });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    return NextResponse.json({ insights: getInsights(getCareerProfile()) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed" }, { status: 500 });
  }
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
