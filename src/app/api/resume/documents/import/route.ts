import { NextRequest, NextResponse } from "next/server";
import { CareerSource } from "@/types/resume";
import { getMemoriesForAIContext, getStoredProfile } from "@/lib/storage";
import { defaultTemplate } from "@/lib/resume/templates";
import { careerAsHolder, diffLinks } from "@/lib/resume/links";
import { newId } from "@/lib/resume/text";
import { buildCareerProfile } from "@/server/resume/career";
import { extractResumeText } from "@/server/resume/extract";
import { documentFromSource } from "@/server/resume/import-document";
import { newDocumentShell, rememberLinks, sanitizeDesign } from "@/server/resume/service";
import { getCareerProfile, saveCareerProfile, saveResumeDocument, spreadLinks } from "@/server/resume/store";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST /api/resume/documents/import (multipart/form-data)
 *   file           the current resume or CV (PDF, DOCX, TXT, MD)
 *   format         "resume" | "cv"
 *   addToProfile   "1" to also merge its content into the career profile
 */
async function POST_handler(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    const format = form.get("format") === "cv" ? "cv" : "resume";

    const { text, links } = await extractResumeText(file);
    if (text.length < 80) {
      return NextResponse.json({ error: "Almost no text could be read from this file (is it a scanned image?)." }, { status: 400 });
    }
    const label = file.name.replace(/\.[^.]+$/, "");
    const source: CareerSource = {
      id: newId("src"),
      kind: "upload",
      label,
      fileName: file.name,
      chars: text.length,
      addedAt: new Date().toISOString(),
      text: text.slice(0, 60000),
    };

    let profileUpdated = false;
    if (form.get("addToProfile") === "1") {
      const previous = getCareerProfile();
      const { career } = await buildCareerProfile({
        sources: [source],
        aboutMe: "",
        previous: previous ? structuredClone(previous) : null,
        profile: await getStoredProfile(),
        memories: await getMemoriesForAIContext(),
      });
      const saved = saveCareerProfile(career);
      if (previous) spreadLinks(diffLinks(careerAsHolder(previous), careerAsHolder(saved)));
      profileUpdated = true;
    }

    const content = await documentFromSource(source, format, getCareerProfile());
    const template = defaultTemplate(format);
    const doc = newDocumentShell({
      format,
      name: label.slice(0, 120),
      target: { jobTitle: content.basics.headline || "General" },
      basics: content.basics,
      sections: content.sections,
      design: sanitizeDesign({ template, showPhoto: format === "cv" ? true : undefined }, template),
      generatedBy: "blank",
    });
    saveResumeDocument(doc);
    rememberLinks(null, doc);

    return NextResponse.json({ document: doc, usedAI: content.usedAI, linksFound: links, profileUpdated });
  } catch (error) {
    console.error("[resume] document import failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}

export const POST = sandboxed(POST_handler);
