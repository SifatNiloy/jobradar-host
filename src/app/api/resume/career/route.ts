import { NextRequest, NextResponse } from "next/server";
import { getCareerProfile, saveCareerProfile, spreadLinks } from "@/server/resume/store";
import { careerAsHolder, diffLinks, removedLinks } from "@/lib/resume/links";
import { profileResumeSources } from "@/server/resume/service";
import { emptyCareer, normalizeCareer } from "@/lib/resume/assemble";
import { isGeminiAvailable } from "@/services/ai/gemini";

export const dynamic = "force-dynamic";

/** GET /api/resume/career — the master career profile (null until built) plus setup hints. */
export async function GET() {
  const career = getCareerProfile();
  const profileResumes = await profileResumeSources();
  return NextResponse.json({
    career: career ? { ...career, sources: career.sources.map((s) => ({ ...s, text: undefined })) } : null,
    profileResumes: profileResumes.map((s) => ({ id: s.id, label: s.label, fileName: s.fileName, chars: s.chars })),
    aiAvailable: isGeminiAvailable(),
  });
}

/** PUT /api/resume/career — save manual edits. Sources and Q&A facts are kept unless provided. */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const previous = getCareerProfile() || emptyCareer();
    const next = normalizeCareer(body, structuredClone(previous));
    next.sources = previous.sources;
    if (!Array.isArray(body.facts)) next.facts = previous.facts;
    if (previous.builtWith === null) next.builtWith = "manual";
    const saved = saveCareerProfile(next);
    const before = careerAsHolder(previous);
    const after = careerAsHolder(saved);
    const documentsUpdated = spreadLinks(diffLinks(before, after), { removed: removedLinks(before, after) });
    return NextResponse.json({
      career: { ...saved, sources: saved.sources.map((s) => ({ ...s, text: undefined })) },
      documentsUpdated,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save" }, { status: 400 });
  }
}
