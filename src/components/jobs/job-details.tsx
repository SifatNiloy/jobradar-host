"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Job } from "@/types/job";
import { JobModal } from "./job-modal";
import { useSaveJob } from "@/hooks/use-job-actions";

/** Loads the full job (list items are slim) and shows the job details modal. */
export function JobDetails({ jobId, onClose }: { jobId: string | null; onClose: () => void }) {
  const saveJob = useSaveJob();
  const { data, isLoading, isError } = useQuery<{ job: Job }>({
    queryKey: ["job", jobId],
    enabled: Boolean(jobId),
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId!)}`);
      if (!res.ok) throw new Error("Job not found");
      return res.json();
    },
    staleTime: 60_000,
  });

  if (!jobId) return null;

  if (isLoading || isError || !data?.job) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px]" onClick={onClose}>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-4 text-sm text-fg shadow-2xl">
          {isError ? (
            <>This job is no longer in the database.</>
          ) : (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-accent" /> Loading job…
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <JobModal
      job={data.job}
      onClose={onClose}
      onUpdateStatus={(id, status, notes) => saveJob.mutate({ jobId: id, status, notes })}
    />
  );
}
