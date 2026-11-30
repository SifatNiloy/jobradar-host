import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredProfile } from "@/lib/storage";
import { UserProfile } from "@/types/profile";
import { rescoreAllJobs } from "@/server/jobs/rescore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const profile = await getStoredProfile();
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load profile" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as UserProfile;
    if (!body || !Array.isArray(body.skills)) {
      return NextResponse.json({ error: "Invalid profile data format" }, { status: 400 });
    }
    const updatedProfile = await saveStoredProfile(body);
    // Match scores depend on the profile, so refresh them for every stored job.
    const rescoredCount = await rescoreAllJobs(updatedProfile);
    return NextResponse.json({ profile: updatedProfile, rescoredCount });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to update profile" }, { status: 500 });
  }
}
