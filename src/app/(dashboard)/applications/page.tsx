"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Job, SavedStatus } from "@/types/job";
import { MatchBadge } from "@/components/jobs/match-badge";
import { JobModal } from "@/components/jobs/job-modal";
import { formatSalary, formatRelativeTime } from "@/lib/utils";
import { KanbanSquare, Building2, MapPin, ChevronRight, ChevronLeft, Plus, ExternalLink, Sparkles } from "lucide-react";

const COLUMNS: { id: SavedStatus; label: string; color: string; badgeBg: string }[] = [
  { id: "SAVED", label: "Saved Roles", color: "border-blue-500/30", badgeBg: "bg-blue-500/10 text-blue-400 border-blue-500/20" },
  { id: "INTERESTED", label: "Targeting", color: "border-indigo-500/30", badgeBg: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" },
  { id: "APPLIED", label: "Applied", color: "border-amber-500/30", badgeBg: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  { id: "INTERVIEW", label: "Interviewing", color: "border-purple-500/30", badgeBg: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  { id: "OFFER", label: "Offers / Won", color: "border-emerald-500/30", badgeBg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  { id: "REJECTED", label: "Archived", color: "border-slate-700/50", badgeBg: "bg-slate-800 text-slate-400 border-slate-700" }
];

export default function ApplicationsPage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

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

  const handleMoveColumn = (jobId: string, currentStatus: SavedStatus, direction: "left" | "right") => {
    const colIds: SavedStatus[] = ["SAVED", "INTERESTED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
    const currentIndex = colIds.indexOf(currentStatus);
    const newIndex = direction === "right" ? currentIndex + 1 : currentIndex - 1;

    if (newIndex >= 0 && newIndex < colIds.length) {
      saveStatusMutation.mutate({ jobId, status: colIds[newIndex] });
    }
  };

  const handleUpdateStatusInModal = (jobId: string, status: SavedStatus | null, notes?: string) => {
    saveStatusMutation.mutate({ jobId, status, notes });
    if (selectedJob && selectedJob.id === jobId) {
      setSelectedJob({ ...selectedJob, savedStatus: status, savedNotes: notes });
    }
  };

  const savedList = data?.saved || [];

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <KanbanSquare className="h-6 w-6 text-indigo-400" />
            Application Tracking Pipeline
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your full hiring journey from initial bookmark to interviews and offers.
          </p>
        </div>

        <div className="text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
          Active Pipeline: <span className="font-bold text-slate-200">{savedList.length} opportunities</span>
        </div>
      </div>

      {/* Kanban Board Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 min-h-[650px] overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const colJobs = savedList.filter((item) => item.status === col.id);

          return (
            <div
              key={col.id}
              className="flex flex-col bg-[#0c1222]/80 rounded-2xl border border-slate-800/90 overflow-hidden shadow-md"
            >
              {/* Column Header */}
              <div className="p-3.5 border-b border-slate-800/80 bg-[#0f172a] flex items-center justify-between">
                <span className="font-semibold text-xs text-slate-200 tracking-wide uppercase">
                  {col.label}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${col.badgeBg}`}>
                  {colJobs.length}
                </span>
              </div>

              {/* Column Cards List */}
              <div className="p-2.5 flex-1 space-y-2.5 overflow-y-auto max-h-[70vh]">
                {colJobs.length === 0 ? (
                  <div className="h-32 border border-dashed border-slate-800/70 rounded-xl flex items-center justify-center text-slate-500 text-xs">
                    Empty stage
                  </div>
                ) : (
                  colJobs.map(({ job, notes }) => (
                    <div
                      key={job.id}
                      onClick={() => setSelectedJob({ ...job, savedStatus: col.id, savedNotes: notes })}
                      className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800/80 hover:border-slate-700 hover:bg-slate-850 transition-all cursor-pointer shadow-sm space-y-2.5 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-blue-400 transition-colors line-clamp-1">
                          {job.title}
                        </h4>
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20 shrink-0">
                          {job.match?.overallScore || 0}%
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 flex items-center justify-between">
                        <span className="font-medium text-slate-300 flex items-center gap-1 truncate max-w-[110px]">
                          <Building2 className="h-3 w-3 text-slate-500 shrink-0" />
                          {job.company}
                        </span>
                        <span className="text-[10px] capitalize text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">
                          {job.remoteType}
                        </span>
                      </div>

                      {notes && (
                        <p className="text-[10px] text-slate-400 line-clamp-2 bg-slate-950 p-1.5 rounded-lg border border-slate-800/60">
                          {notes}
                        </p>
                      )}

                      {/* Quick Move Pipeline Buttons */}
                      <div className="pt-1 flex items-center justify-between border-t border-slate-800/60 text-slate-500 text-[10px]">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveColumn(job.id, col.id, "left");
                          }}
                          disabled={col.id === "SAVED"}
                          className="p-1 hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                          title="Move left"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>

                        <span className="text-[10px] text-slate-400">
                          {formatRelativeTime(job.postedAt)}
                        </span>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveColumn(job.id, col.id, "right");
                          }}
                          disabled={col.id === "REJECTED"}
                          className="p-1 hover:text-slate-200 disabled:opacity-20 cursor-pointer"
                          title="Move right"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Details Modal */}
      <JobModal
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onUpdateStatus={handleUpdateStatusInModal}
      />
    </div>
  );
}
