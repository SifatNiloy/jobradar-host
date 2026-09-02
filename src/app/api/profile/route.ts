import { NextRequest, NextResponse } from "next/server";
import { getStoredProfile, saveStoredProfile, getStoredJobs, saveStoredJobs } from "@/lib/storage";
import { UserProfile } from "@/types/profile";
import { computeJobMatch } from "@/services/ai/scorer";

export async function GET() {
  try {
    const profile = await getStoredProfile();
    return NextResponse.json({ profile });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to load profile" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as UserProfile;
    if (!body || !Array.isArray(body.skills)) {
      return NextResponse.json({ error: "Invalid profile data format" }, { status: 400 });
    }

    const updatedProfile = await saveStoredProfile(body);

    // Recalculate AI match scores for all stored jobs with the updated profile
    const currentJobs = await getStoredJobs();
    const rescoredJobs = await Promise.all(
      currentJobs.map(async (job) => {
        const match = await computeJobMatch(job, updatedProfile);
        return { ...job, match };
      })
    );
    await saveStoredJobs(rescoredJobs);

    return NextResponse.json({ profile: updatedProfile, rescoredCount: rescoredJobs.length });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to update profile" }, { status: 500 });
  }
}
