import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredProfile } from "@/lib/storage";
import { UserProfile } from "@/types/profile";
import { rescoreAllJobs } from "@/server/jobs/rescore";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";

async function GET_handler() {
  try {
    const profile = await getStoredProfile();
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to load profile" }, { status: 500 });
  }
}

async function PUT_handler(req: NextRequest) {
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

export const GET = sandboxed(GET_handler);
export const PUT = sandboxed(PUT_handler);
