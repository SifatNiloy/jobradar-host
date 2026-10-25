"use client";

import { useState, useRef } from "react";
import { UserResume, UserProfile } from "@/types/profile";
import {
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Save,
  AlertCircle,
  RefreshCw,
  Plus,
  Edit2,
  Check,
  X,
  Target,
  Layers,
} from "lucide-react";

interface MultiResumeUploaderProps {
  resumes?: UserResume[];
  activeResumeId?: string;
  onProfileUpdated: (updatedProfile: UserProfile, message?: string) => void;
}

const MAX_RESUMES = 5;

export function MultiResumeUploader({
  resumes = [],
  activeResumeId,
  onProfileUpdated,
}: MultiResumeUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSyncingId, setIsSyncingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Transcript state per resume
  const [openTranscriptId, setOpenTranscriptId] = useState<string | null>(null);
  const [transcriptText, setTranscriptText] = useState<string>("");
  const [isSavingTranscript, setIsSavingTranscript] = useState(false);

  // Inline rename label state
  const [editingLabelId, setEditingLabelId] = useState<string | null>(null);
  const [tempLabel, setTempLabel] = useState<string>("");

  // Optional custom label for new upload
  const [newResumeLabel, setNewResumeLabel] = useState("");

  const activeResume = resumes.find((r) => r.id === activeResumeId) || resumes.find((r) => r.isActive) || resumes[0];

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (resumes.length >= MAX_RESUMES) {
      setErrorMsg(`Maximum ${MAX_RESUMES} resumes reached. Please remove an existing resume before uploading.`);
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append("file", file);
    if (newResumeLabel.trim()) {
      formData.append("label", newResumeLabel.trim());
    }

    try {
      const res = await fetch("/api/profile/resume", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to parse resume");
      }

      setNewResumeLabel("");
      const successMsg = `🎉 Extracted & synchronized details from "${data.resume.label}" into your profile!`;
      setSuccessBanner(successMsg);
      onProfileUpdated(data.profile, successMsg);
      setTimeout(() => setSuccessBanner(null), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "Resume upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSetActive = async (resume: UserResume) => {
    if (resume.id === activeResumeId) return;
    setIsSyncingId(resume.id);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/profile/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_active",
          resumeId: resume.id,
          syncProfileFields: true,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to switch active resume");
      }

      const msg = `✓ "${resume.label}" is now active. Job matching and profile details updated!`;
      setSuccessBanner(msg);
      onProfileUpdated(data.profile, msg);
      setTimeout(() => setSuccessBanner(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to switch active resume");
    } finally {
      setIsSyncingId(null);
    }
  };

  const handleReExtract = async (resume: UserResume) => {
    setIsSyncingId(resume.id);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/profile/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "re_extract",
          resumeId: resume.id,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to re-extract resume details");
      }

      const msg = `✓ Re-extracted and updated profile details from "${resume.label}"!`;
      setSuccessBanner(msg);
      onProfileUpdated(data.profile, msg);
      setTimeout(() => setSuccessBanner(null), 4500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to re-extract resume");
    } finally {
      setIsSyncingId(null);
    }
  };

  const handleRemoveResume = async (resume: UserResume) => {
    if (!confirm(`Are you sure you want to delete "${resume.label}"?`)) return;

    try {
      const res = await fetch(`/api/profile/resume?id=${resume.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete resume");
      }

      if (openTranscriptId === resume.id) setOpenTranscriptId(null);
      onProfileUpdated(data.profile, `Removed "${resume.label}".`);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to delete resume");
    }
  };

  const handleSaveTranscript = async (resumeId: string) => {
    setIsSavingTranscript(true);
    try {
      const res = await fetch("/api/profile/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_transcript",
          resumeId,
          extractedText: transcriptText,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onProfileUpdated(data.profile, "Transcript updated!");
        // Now trigger re-extraction to apply changes to profile
        await handleReExtract(resumes.find((r) => r.id === resumeId)!);
      }
    } catch (err: any) {
      setErrorMsg("Failed to save transcript");
    } finally {
      setIsSavingTranscript(false);
    }
  };

  const handleSaveLabel = async (resumeId: string) => {
    if (!tempLabel.trim()) {
      setEditingLabelId(null);
      return;
    }

    try {
      const res = await fetch("/api/profile/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_label",
          resumeId,
          label: tempLabel.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onProfileUpdated(data.profile);
      }
    } finally {
      setEditingLabelId(null);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-blue-600/20 to-indigo-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 shadow-inner">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Resume Documents &amp; AI Multi-Profile
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/25">
                Up to 5 Resumes
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Upload multiple targeted resumes (e.g. Frontend, Full Stack, DevOps). The AI extracts details automatically and powers tailored job matching.
            </p>
          </div>
        </div>

        {/* Capacity Indicator */}
        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-2xl">
          <div className="flex gap-1">
            {Array.from({ length: MAX_RESUMES }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-2.5 rounded-full transition-all ${
                  idx < resumes.length
                    ? "bg-gradient-to-r from-blue-500 to-indigo-500 shadow-sm shadow-blue-500/50"
                    : "bg-slate-800 border border-slate-700/60"
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-slate-300 font-mono">
            {resumes.length} / {MAX_RESUMES} Resumes
          </span>
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.docx,.md"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* Alerts */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-200">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {successBanner && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-between gap-3 shadow-lg shadow-emerald-950/30 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="font-semibold">{successBanner}</span>
          </div>
          <button onClick={() => setSuccessBanner(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Resumes List */}
      {resumes.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-blue-400" />
              Uploaded Resumes ({resumes.length})
            </span>
            <span className="text-[11px] text-slate-400">
              The <strong className="text-emerald-400">Active</strong> resume is used for Discovery &amp; Profile scoring
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {resumes.map((resume) => {
              const isActive = resume.id === activeResume?.id || resume.isActive;
              const isSyncing = isSyncingId === resume.id;
              const isEditingLabel = editingLabelId === resume.id;
              const isTranscriptOpen = openTranscriptId === resume.id;

              return (
                <div
                  key={resume.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                    isActive
                      ? "bg-blue-950/30 border-blue-500/50 shadow-lg shadow-blue-500/10 ring-1 ring-blue-500/30"
                      : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Left: Icon + Labels */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 border ${
                          isActive
                            ? "bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-600/30"
                            : "bg-slate-900 border-slate-700 text-slate-400"
                        }`}
                      >
                        <FileText className="h-5 w-5" />
                      </div>

                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isEditingLabel ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={tempLabel}
                                onChange={(e) => setTempLabel(e.target.value)}
                                className="px-2 py-0.5 rounded-lg bg-slate-900 border border-blue-500 text-xs text-white focus:outline-none"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveLabel(resume.id)}
                                className="p-1 rounded-md bg-blue-600 text-white hover:bg-blue-500"
                              >
                                <Check className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => setEditingLabelId(null)}
                                className="p-1 rounded-md bg-slate-800 text-slate-400 hover:text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-white tracking-tight truncate max-w-[280px]">
                                {resume.label}
                              </h4>
                              <button
                                onClick={() => {
                                  setEditingLabelId(resume.id);
                                  setTempLabel(resume.label);
                                }}
                                className="text-slate-500 hover:text-slate-300 p-0.5"
                                title="Rename resume"
                              >
                                <Edit2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}

                          {isActive && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 [data-theme=light]:text-emerald-700 border border-emerald-500/30 flex items-center gap-1 shadow-xs">
                              <CheckCircle2 className="h-3 w-3 text-emerald-400 [data-theme=light]:text-emerald-700" />
                              Active for Job Matching
                            </span>
                          )}

                          {resume.targetTitle && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 [data-theme=light]:bg-slate-100 text-indigo-300 [data-theme=light]:text-indigo-700 border border-slate-700 [data-theme=light]:border-slate-300 flex items-center gap-1">
                              <Target className="h-2.5 w-2.5 text-indigo-400 [data-theme=light]:text-indigo-600" />
                              {resume.targetTitle}
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                          <span className="text-slate-300 font-medium">{resume.fileName}</span>
                          <span>•</span>
                          <span>{(resume.fileSize / 1024).toFixed(1)} KB</span>
                          <span>•</span>
                          <span>Uploaded {new Date(resume.uploadedAt).toLocaleDateString()}</span>
                          {resume.pageCount && (
                            <>
                              <span>•</span>
                              <span>{resume.pageCount} {resume.pageCount === 1 ? "page" : "pages"}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Action Buttons */}
                    <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => handleSetActive(resume)}
                          disabled={isSyncing}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer border border-slate-700 flex items-center gap-1.5 shadow-sm group"
                          title="Set as primary resume for discovery & matching"
                        >
                          <CheckCircle2 className="h-3 w-3 text-slate-400 group-hover:text-emerald-400 transition-colors" />
                          <span>Set Active</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleReExtract(resume)}
                        disabled={isSyncing}
                        className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 [data-theme=light]:text-blue-700 border border-blue-500/30 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                        title="Re-run AI extraction and update all profile fields (skills, education, info) from this resume"
                      >
                        <RefreshCw className={`h-3 w-3 text-blue-400 [data-theme=light]:text-blue-600 ${isSyncing ? "animate-spin" : ""}`} />
                        <span>{isSyncing ? "Syncing..." : "Sync to Profile"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isTranscriptOpen) {
                            setOpenTranscriptId(null);
                          } else {
                            setOpenTranscriptId(resume.id);
                            setTranscriptText(resume.extractedText);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors cursor-pointer border border-slate-700 flex items-center gap-1"
                      >
                        <span>Transcript</span>
                        {isTranscriptOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveResume(resume)}
                        className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete resume"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Transcript Editor */}
                  {isTranscriptOpen && (
                    <div className="mt-4 pt-4 border-t border-slate-800 space-y-3 animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-blue-400" />
                          Extracted Text Transcript ({resume.extractedText.length} characters)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveTranscript(resume.id)}
                            disabled={isSavingTranscript}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            <Save className="h-3 w-3" />
                            <span>{isSavingTranscript ? "Saving..." : "Save & Re-Sync Profile"}</span>
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={transcriptText}
                        onChange={(e) => setTranscriptText(e.target.value)}
                        rows={7}
                        className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono leading-relaxed focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-y"
                        placeholder="Resume transcript text..."
                      />
                      <p className="text-[11px] text-slate-400">
                        Editing the transcript allows you to refine details or paste raw resume text. Clicking <strong>Save &amp; Re-Sync</strong> will re-extract all profile fields automatically.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload Zone for Adding New Resume */}
      {resumes.length < MAX_RESUMES ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="text"
              value={newResumeLabel}
              onChange={(e) => setNewResumeLabel(e.target.value)}
              placeholder='Optional Resume Target / Label (e.g. "Frontend Specialist", "Full Stack")'
              className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Reading &amp; Extracting Details...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Upload Resume ({resumes.length + 1} of {MAX_RESUMES})</span>
                </>
              )}
            </button>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-800 hover:border-blue-500/50 rounded-2xl p-6 text-center bg-slate-950/30 hover:bg-blue-500/5 transition-all cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold text-white group-hover:text-blue-300 transition-colors">
              Click or Drag &amp; Drop to upload PDF, TXT, DOCX, or Markdown
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              AI automatically extracts your full name, headline, experience, skills matrix, education, and credentials directly into your profile details below.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-300 flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            You have uploaded the maximum of <strong>{MAX_RESUMES} resumes</strong>. Delete or replace an existing resume if you want to upload a new version.
          </span>
        </div>
      )}
    </div>
  );
}
