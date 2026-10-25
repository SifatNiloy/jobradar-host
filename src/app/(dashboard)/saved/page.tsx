"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Job, SavedStatus } from "@/types/job";
import { JobCard } from "@/components/jobs/job-card";
import { JobModal } from "@/components/jobs/job-modal";
import { Bookmark } from "lucide-react";

export default function SavedJobsPage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data, isLoading } = useQuery<{ saved: { jobId: string; status: SavedStatus; notes?: string; job: Job }[] }>({
    queryKey: ["saved"],
    queryFn: async () => {
      const res = await fetch("/api/saved");
      return res.json();
    }
  });

  const saveStatusMutation = useMutation({
    mutationFn: async ({ jobId, status, notes }: { jobId: string; status: SavedStatus | null; notes?: string }) => {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, status, notes })
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
    }
  });

  const handleToggleSave = (job: Job, newStatus: SavedStatus | null) => {
    saveStatusMutation.mutate({ jobId: job.id, status: newStatus });
  };

  const handleUpdateStatusInModal = (jobId: string, status: SavedStatus | null, notes?: string) => {
    saveStatusMutation.mutate({ jobId, status, notes });
    if (selectedJob && selectedJob.id === jobId) {
      setSelectedJob({ ...selectedJob, savedStatus: status, savedNotes: notes });
    }
  };

  const savedList = data?.saved || [];
  const filteredList = statusFilter === "all"
    ? savedList
    : savedList.filter((item) => item.status === statusFilter);

  const statusCounts = savedList.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Bookmark className="h-6 w-6 text-amber-400" />
            Saved & Bookmarked Opportunities
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Keep track of roles you're interested in, prepare applications, and monitor status.
          </p>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-slate-900 [data-theme=light]:bg-white border border-slate-800 [data-theme=light]:border-slate-200 shadow-sm">
          <span className="text-xs text-slate-400 block">Total Bookmarks</span>
          <span className="text-lg font-bold text-slate-100 [data-theme=light]:text-slate-900">{savedList.length} jobs</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 pt-1">
        {[
          { id: "all", label: "All Saved", count: savedList.length },
          { id: "SAVED", label: "Saved", count: statusCounts["SAVED"] || 0 },
          { id: "INTERESTED", label: "Interested", count: statusCounts["INTERESTED"] || 0 },
          { id: "APPLIED", label: "Applied", count: statusCounts["APPLIED"] || 0 },
          { id: "INTERVIEW", label: "Interviewing", count: statusCounts["INTERVIEW"] || 0 },
          { id: "OFFER", label: "Offers", count: statusCounts["OFFER"] || 0 },
          { id: "REJECTED", label: "Archived", count: statusCounts["REJECTED"] || 0 },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-2 ${
              statusFilter === tab.id
                ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-500/20"
                : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
            }`}
          >
            <span>{tab.label}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/30 font-bold">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Saved Jobs List */}
      {isLoading ? (
        <div className="p-8 text-center text-slate-400">Loading saved jobs...</div>
      ) : filteredList.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-slate-900/40 border border-slate-800 space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
            <Bookmark className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-200">No saved jobs in this category</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Browse the Discover feed and click the bookmark icon on any job card to save it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredList.map(({ job, status, notes }) => (
            <div key={job.id} className="relative">
              <JobCard
                job={{ ...job, savedStatus: status, savedNotes: notes }}
                onSelectJob={(j) => setSelectedJob(j)}
                onToggleSave={handleToggleSave}
              />
              {notes && (
                <div className="mt-2 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">Note: </span>
                  {notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Details Modal */}
      <JobModal
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onUpdateStatus={handleUpdateStatusInModal}
      />
    </div>
  );
}
