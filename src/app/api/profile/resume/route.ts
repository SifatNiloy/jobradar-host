import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredProfile, getStoredJobs, saveStoredJobs } from "@/lib/storage";
import { UserResume } from "@/types/profile";
import { parseResumeToProfileAI, applyExtractedDataToProfile } from "@/services/ai/resume-parser";
import { computeJobMatch } from "@/services/ai/scorer";

const MAX_RESUMES = 5;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const customLabel = (formData.get("label") as string | null)?.trim();
    const customTargetTitle = (formData.get("targetTitle") as string | null)?.trim();

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const currentProfile = await getStoredProfile();
    const existingResumes = Array.isArray(currentProfile.resumes) ? currentProfile.resumes : [];

    if (existingResumes.length >= MAX_RESUMES) {
      return NextResponse.json(
        {
          error: `Maximum ${MAX_RESUMES} resumes reached. Please remove an existing resume before uploading a new one.`,
          maxReached: true,
        },
        { status: 400 }
      );
    }

    const fileName = file.name || "resume.pdf";
    const fileSize = file.size;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";
    let pageCount = 1;

    const lowerName = fileName.toLowerCase();

    if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
      try {
        const pdfModule = await import("pdf-parse");
        if (typeof (pdfModule as any).PDFParse === "function") {
          const parser: any = new (pdfModule as any).PDFParse({ data: buffer });
          if (typeof parser.load === "function") {
            await parser.load();
          }
          const parsed = await parser.getText();
          if (typeof parsed === "string") {
            extractedText = parsed;
          } else if (parsed && typeof parsed.text === "string") {
            extractedText = parsed.text;
          } else if (parsed && Array.isArray(parsed.pages)) {
            extractedText = parsed.pages.map((p: any) => p.text || "").join("\n");
            pageCount = parsed.pages.length;
          }
          if (typeof parser.destroy === "function") {
            await parser.destroy();
          }
        } else if (typeof (pdfModule as any).default === "function") {
          const data = await (pdfModule as any).default(buffer);
          extractedText = data.text || "";
          pageCount = data.numpages || 1;
        } else if (typeof (pdfModule as any) === "function") {
          const data = await (pdfModule as any)(buffer);
          extractedText = data.text || "";
          pageCount = data.numpages || 1;
        } else {
          extractedText = buffer.toString("utf8").replace(/[^\x20-\x7E\n\r\t]/g, " ");
        }
      } catch (pdfErr: any) {
        console.warn("PDF parser fallback:", pdfErr?.message);
        const rawStr = buffer.toString("binary");
        const matches = rawStr.match(/[\x20-\x7E\r\n\t]{4,}/g) || [];
        extractedText = matches.join(" ").slice(0, 50000);
      }
    } else {
      extractedText = buffer.toString("utf8");
    }

    // Clean up excessive whitespace
    extractedText = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n\s*\n+/g, "\n\n")
      .trim();

    if (!extractedText || extractedText.length < 10) {
      extractedText = `Uploaded document: ${fileName} (${Math.round(fileSize / 1024)} KB). Text could not be parsed automatically.`;
    }

    // Run AI structured extraction on the resume transcript
    const extractedData = await parseResumeToProfileAI(extractedText);

    const resumeId = `res-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const label = customLabel || extractedData.title || fileName.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
    const targetTitle = customTargetTitle || extractedData.title || undefined;

    const newResume: UserResume = {
      id: resumeId,
      label,
      targetTitle,
      fileName,
      fileSize,
      uploadedAt: new Date().toISOString(),
      extractedText: extractedText.slice(0, 100000),
      pageCount,
      isActive: true, // The newly uploaded resume becomes active
      extractedData: {
        name: extractedData.name,
        title: extractedData.title,
        email: extractedData.email,
        currentLocation: extractedData.currentLocation,
        yearsOfExperience: extractedData.yearsOfExperience,
        seniorityLevel: extractedData.seniorityLevel,
        skills: extractedData.skills?.map((s) => s.name),
        summary: extractedData.bio,
      },
    };

    // Deactivate previous resumes and add new one
    const updatedResumes = existingResumes.map((r) => ({ ...r, isActive: false }));
    updatedResumes.unshift(newResume); // Put latest on top

    // Automatically apply extracted details into profile
    const updatedProfile = applyExtractedDataToProfile(currentProfile, extractedData);
    updatedProfile.resumes = updatedResumes;
    updatedProfile.activeResumeId = newResume.id;
    updatedProfile.resume = newResume; // legacy compatibility

    await saveStoredProfile(updatedProfile);

    // Asynchronously rescore stored jobs against the newly updated profile in background
    try {
      const currentJobs = await getStoredJobs();
      if (currentJobs.length > 0) {
        Promise.all(
          currentJobs.map(async (job) => {
            const match = await computeJobMatch(job, updatedProfile);
            return { ...job, match };
          })
        ).then((rescored) => saveStoredJobs(rescored)).catch((e) => console.warn("Background rescore error:", e));
      }
    } catch {}

    return NextResponse.json({
      success: true,
      resume: newResume,
      resumes: updatedResumes,
      profile: updatedProfile,
      extractedData,
      message: `Parsed and synced details for "${label}" into your profile!`,
    });
  } catch (error: any) {
    console.error("Resume upload failed:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process resume file" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, resumeId, extractedText, label, targetTitle, syncProfileFields = true } = body;
    let currentProfile = await getStoredProfile();
    const existingResumes: UserResume[] = Array.isArray(currentProfile.resumes) ? currentProfile.resumes : [];

    // ACTION 1: Switch Active Resume
    if (action === "set_active") {
      if (!resumeId) {
        return NextResponse.json({ error: "resumeId required" }, { status: 400 });
      }

      const targetResume = existingResumes.find((r) => r.id === resumeId);
      if (!targetResume) {
        return NextResponse.json({ error: "Resume not found" }, { status: 404 });
      }

      const updatedResumes = existingResumes.map((r) => ({
        ...r,
        isActive: r.id === resumeId,
      }));

      currentProfile.resumes = updatedResumes;
      currentProfile.activeResumeId = resumeId;
      currentProfile.resume = { ...targetResume, isActive: true };

      // Re-apply target resume's extracted details if requested
      if (syncProfileFields && targetResume.extractedText) {
        const extractedData = await parseResumeToProfileAI(targetResume.extractedText);
        currentProfile = applyExtractedDataToProfile(currentProfile, extractedData);
        currentProfile.resumes = updatedResumes;
        currentProfile.activeResumeId = resumeId;
        currentProfile.resume = { ...targetResume, isActive: true };
      }

      await saveStoredProfile(currentProfile);

      // Trigger job rescore
      const currentJobs = await getStoredJobs();
      if (currentJobs.length > 0) {
        Promise.all(
          currentJobs.map(async (job) => {
            const match = await computeJobMatch(job, currentProfile);
            return { ...job, match };
          })
        ).then((rescored) => saveStoredJobs(rescored)).catch((e) => console.warn("Rescore error:", e));
      }

      return NextResponse.json({
        success: true,
        profile: currentProfile,
        resumes: updatedResumes,
        activeResumeId: resumeId,
        message: `"${targetResume.label}" is now your active matching resume.`,
      });
    }

    // ACTION 2: Re-extract details from a specific resume
    if (action === "re_extract") {
      const targetResume = existingResumes.find((r) => r.id === resumeId) || existingResumes[0];
      if (!targetResume || !targetResume.extractedText) {
        return NextResponse.json({ error: "No resume text found to extract" }, { status: 400 });
      }

      const extractedData = await parseResumeToProfileAI(targetResume.extractedText);

      // Update resume snapshot
      targetResume.extractedData = {
        name: extractedData.name,
        title: extractedData.title,
        email: extractedData.email,
        currentLocation: extractedData.currentLocation,
        yearsOfExperience: extractedData.yearsOfExperience,
        seniorityLevel: extractedData.seniorityLevel,
        skills: extractedData.skills?.map((s) => s.name),
        summary: extractedData.bio,
      };

      const updatedProfile = applyExtractedDataToProfile(currentProfile, extractedData);
      updatedProfile.resumes = existingResumes;
      if (currentProfile.activeResumeId === targetResume.id) {
        updatedProfile.resume = targetResume;
      }

      await saveStoredProfile(updatedProfile);

      // Rescore jobs
      const currentJobs = await getStoredJobs();
      if (currentJobs.length > 0) {
        Promise.all(
          currentJobs.map(async (job) => {
            const match = await computeJobMatch(job, updatedProfile);
            return { ...job, match };
          })
        ).then((rescored) => saveStoredJobs(rescored)).catch((e) => console.warn("Rescore error:", e));
      }

      return NextResponse.json({
        success: true,
        profile: updatedProfile,
        extractedData,
        message: `Extracted and synchronized details from "${targetResume.label}"!`,
      });
    }

    // ACTION 3: Update Transcript Text
    if (action === "update_transcript" || (!action && extractedText !== undefined)) {
      const targetResume = resumeId ? existingResumes.find((r) => r.id === resumeId) : existingResumes[0];
      if (targetResume) {
        targetResume.extractedText = extractedText || "";
        targetResume.fileSize = (extractedText || "").length;
      } else {
        const newResume: UserResume = {
          id: `res-${Date.now()}`,
          label: "Manual Resume Profile",
          fileName: "Manual Resume Profile",
          fileSize: (extractedText || "").length,
          uploadedAt: new Date().toISOString(),
          extractedText: extractedText || "",
          isActive: true,
        };
        existingResumes.push(newResume);
        currentProfile.resumes = existingResumes;
        currentProfile.activeResumeId = newResume.id;
        currentProfile.resume = newResume;
      }

      await saveStoredProfile(currentProfile);
      return NextResponse.json({ success: true, profile: currentProfile, resumes: existingResumes });
    }

    // ACTION 4: Update Label or Target Title
    if (action === "update_label") {
      const targetResume = existingResumes.find((r) => r.id === resumeId);
      if (!targetResume) {
        return NextResponse.json({ error: "Resume not found" }, { status: 404 });
      }
      if (label) targetResume.label = label.trim();
      if (targetTitle !== undefined) targetResume.targetTitle = targetTitle.trim() || undefined;

      await saveStoredProfile(currentProfile);
      return NextResponse.json({ success: true, profile: currentProfile, resumes: existingResumes });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to update resume" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const resumeId = url.searchParams.get("id");

    const currentProfile = await getStoredProfile();
    const existingResumes: UserResume[] = Array.isArray(currentProfile.resumes) ? currentProfile.resumes : [];

    if (!resumeId) {
      // Clear all resumes
      currentProfile.resumes = [];
      currentProfile.resume = null;
      currentProfile.activeResumeId = undefined;
      await saveStoredProfile(currentProfile);
      return NextResponse.json({ success: true, resumes: [], profile: currentProfile, message: "All resumes removed" });
    }

    const filtered = existingResumes.filter((r) => r.id !== resumeId);

    // If deleted resume was active, set the first remaining as active
    if (currentProfile.activeResumeId === resumeId) {
      if (filtered.length > 0) {
        filtered[0].isActive = true;
        currentProfile.activeResumeId = filtered[0].id;
        currentProfile.resume = filtered[0];
      } else {
        currentProfile.activeResumeId = undefined;
        currentProfile.resume = null;
      }
    }

    currentProfile.resumes = filtered;
    await saveStoredProfile(currentProfile);

    return NextResponse.json({
      success: true,
      resumes: filtered,
      profile: currentProfile,
      message: "Resume removed",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to remove resume" },
      { status: 500 }
    );
  }
}
