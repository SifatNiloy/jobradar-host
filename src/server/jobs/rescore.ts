import { getJobsSnapshot, mergeJobMatches } from "@/lib/storage";
import { computeJobMatch } from "@/services/ai/scorer";
import { Job } from "@/types/job";
import { UserProfile } from "@/types/profile";

/**
 * Recomputes the heuristic match score of every stored job against `profile` and merges the
 * scores back by job id, so jobs added by a concurrent discovery scan are not lost.
 */
export async function rescoreAllJobs(profile: UserProfile): Promise<number> {
  const jobs = getJobsSnapshot().value;
  const matches = new Map<string, Job["match"]>();
  for (const job of jobs) {
    matches.set(job.id, await computeJobMatch(job, profile, { useAI: false }));
  }
  return mergeJobMatches(matches);
}

/** Fire-and-forget variant for request handlers that should not wait for the rescore. */
export function rescoreAllJobsInBackground(profile: UserProfile) {
  rescoreAllJobs(profile).catch((err) => console.warn("[rescore] background rescore failed:", err));
}
