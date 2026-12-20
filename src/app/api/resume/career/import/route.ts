import { NextRequest, NextResponse } from "next/server";
import { CareerSource } from "@/types/resume";
import { getMemoriesForAIContext, getStoredProfile } from "@/lib/storage";
import { buildCareerProfile } from "@/server/resume/career";
import { extractResumeText } from "@/server/resume/extract";
import { getCareerProfile, saveCareerProfile, spreadLinks } from "@/server/resume/store";
import { careerAsHolder, diffLinks } from "@/lib/resume/links";
import { profileResumeSources } from "@/server/resume/service";
import { newId } from "@/lib/resume/text";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

/**
 * POST /api/resume/career/import (multipart/form-data)
 *   files[]                 resumes / CVs (PDF, DOCX, TXT, MD), up to 6
 *   aboutMe                 free text about the candidate
 *   includeProfileResumes   "1" to also use resumes uploaded on the Profile page
 *   rebuild                 "1" to rebuild from scratch instead of merging into the current profile
 */
async function POST_handler(req: NextRequest) {
  try {
    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 6);
    const aboutMe = String(form.get("aboutMe") || "").slice(0, 8000);
    const includeProfile = form.get("includeProfileResumes") === "1";
    const rebuild = form.get("rebuild") === "1";

    const report: { name: string; chars: number; links?: number; error?: string }[] = [];
    const sources: CareerSource[] = [];
    for (const file of files) {
      try {
        const { text, links } = await extractResumeText(file);
        if (text.length < 80) {
          report.push({ name: file.name, chars: text.length, error: "Almost no text could be read (scanned image?)" });
          continue;
        }
        sources.push({
          id: newId("src"),
          kind: "upload",
          label: file.name.replace(/\.[^.]+$/, ""),
          fileName: file.name,
          chars: text.length,
          addedAt: new Date().toISOString(),
          text: text.slice(0, 60000),
        });
        report.push({ name: file.name, chars: text.length, links });
      } catch (err) {
        report.push({ name: file.name, chars: 0, error: err instanceof Error ? err.message : "Could not read file" });
      }
    }
    if (includeProfile) sources.push(...(await profileResumeSources()));

    const careerBefore = getCareerProfile();
    const previous = rebuild ? null : careerBefore;
    if (sources.length === 0 && !aboutMe.trim() && !previous) {
      return NextResponse.json(
        { error: "Upload at least one resume or write something about yourself.", files: report },
        { status: 400 }
      );
    }

    const { career, usedAI, model } = await buildCareerProfile({
      sources,
      aboutMe,
      previous,
      profile: await getStoredProfile(),
      memories: await getMemoriesForAIContext(),
    });
    const saved = saveCareerProfile(career);
    // Real addresses found in these files also replace older ones in saved documents.
    const before = careerBefore ? careerAsHolder(careerBefore) : null;
    if (before) spreadLinks(diffLinks(before, careerAsHolder(saved)));

    return NextResponse.json({
      career: { ...saved, sources: saved.sources.map((s) => ({ ...s, text: undefined })) },
      usedAI,
      model,
      files: report,
    });
  } catch (error) {
    console.error("[resume] import failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
