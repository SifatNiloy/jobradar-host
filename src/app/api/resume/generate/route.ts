import { NextRequest, NextResponse } from "next/server";
import { QuestionAnswer, ResumeTarget, TargetAnalysis, TemplateId } from "@/types/resume";
import { generateTailored } from "@/server/resume/tailor";
import { ensureCareerProfile, newDocumentShell, sanitizeDesign } from "@/server/resume/service";
import { getResumeDocument, saveCareerProfile, saveResumeDocument } from "@/server/resume/store";
import { linkDocument } from "@/server/resume/insights";
import { defaultTemplate, getTemplate } from "@/lib/resume/templates";
import { newId } from "@/lib/resume/text";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

function cleanAnswers(raw: unknown): QuestionAnswer[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => {
      const r = (a || {}) as Record<string, unknown>;
      return {
        questionId: String(r.questionId || "").slice(0, 80),
        question: String(r.question || "").slice(0, 400),
        selected: Array.isArray(r.selected) ? r.selected.map((s) => String(s).slice(0, 300)).slice(0, 12) : [],
        text: String(r.text || "").slice(0, 2000),
      };
    })
    .filter((a) => a.question && (a.selected.length || a.text.trim()));
}

/**
 * POST /api/resume/generate
 * { target, analysis?, answers?, format, template, baseDocumentId?, rememberAnswers? } → { document, usedAI }
 */
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const target = body.target as ResumeTarget;
    if (!target?.jobTitle?.trim()) return NextResponse.json({ error: "Missing target role" }, { status: 400 });
    const format = body.format === "cv" ? "cv" : "resume";
    const template = (body.template as TemplateId) || defaultTemplate(format);
    const base = body.baseDocumentId ? getResumeDocument(String(body.baseDocumentId)) : null;
    const answers = cleanAnswers(body.answers);
    const analysis = (body.analysis as TargetAnalysis) || null;

    let career = await ensureCareerProfile();

    // Answers become permanent facts, so the next resume does not ask again.
    if (body.rememberAnswers !== false && answers.length) {
      const now = new Date().toISOString();
      for (const a of answers) {
        const answer = [a.selected.join("; "), a.text.trim()].filter(Boolean).join(" — ");
        if (!career.facts.some((f) => f.question === a.question && f.answer === answer)) {
          career.facts.push({ id: newId("fact"), question: a.question, answer, addedAt: now });
        }
      }
      career = saveCareerProfile(career);
    }

    const generated = await generateTailored({ career, target, analysis, answers, format, templateId: template, base });
    // Building on a resume with the same template keeps its spacing and style choices.
    const design = base && base.design.template === template ? base.design : sanitizeDesign({
      template,
      showPhoto: getTemplate(template).cvOnly || format === "cv" ? true : undefined,
    }, template);
    const doc = newDocumentShell({
      format,
      target: { ...target, jobTitle: target.jobTitle.trim() },
      analysis,
      answers,
      basics: generated.basics,
      sections: generated.sections,
      design,
      generatedBy: generated.usedAI ? "ai" : "rules",
      aiModel: generated.model ?? null,
      unverifiedSkills: generated.unverified,
    });
    saveResumeDocument(doc);
    if (typeof body.analyzedJobId === "string" && body.analyzedJobId) linkDocument(body.analyzedJobId, doc.id);
    return NextResponse.json({ document: doc, usedAI: generated.usedAI });
  } catch (error) {
    console.error("[resume] generate failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Generation failed" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
