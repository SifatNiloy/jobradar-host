"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { JobListResponse, SavedStatus } from "@/types/job";
import { SAVED_STATUS_META } from "@/lib/job-format";

interface SaveVars {
  jobId: string;
  status: SavedStatus | null;
  notes?: string;
  silent?: boolean;
}

/**
 * Save / unsave / change the tracker status of a job. Updates every cached job list page
 * optimistically, so the bookmark reacts instantly, and rolls back on failure.
 */
export function useSaveJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ jobId, status, notes }: SaveVars) => {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, status, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update the tracker");
      return data;
    },
    onMutate: async ({ jobId, status, notes }) => {
      await queryClient.cancelQueries({ queryKey: ["jobs"] });
      const previous = queryClient.getQueriesData<JobListResponse>({ queryKey: ["jobs"] });
      queryClient.setQueriesData<JobListResponse>({ queryKey: ["jobs"] }, (old) =>
        old?.items
          ? {
              ...old,
              items: old.items.map((j) =>
                j.id === jobId ? { ...j, savedStatus: status, savedNotes: notes ?? j.savedNotes } : j
              ),
            }
          : old
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      ctx?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toast.error(err instanceof Error ? err.message : "Could not update the tracker");
    },
    onSuccess: (_data, { status, silent }) => {
      if (silent) return;
      if (status === null) toast("Removed from tracker");
      else toast.success(`Marked as ${SAVED_STATUS_META[status]?.label.toLowerCase() || "saved"}`);
    },
    onSettled: (_data, _err, { jobId }) => {
      queryClient.invalidateQueries({ queryKey: ["saved"] });
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
    },
  });
}
