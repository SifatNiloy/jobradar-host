"use client";

import { useState, useRef } from "react";
import { UserResume } from "@/types/profile";
import { FileText, Upload, Trash2, CheckCircle2, ChevronDown, ChevronUp, Save, AlertCircle } from "lucide-react";

interface ResumeUploaderProps {
  resume: UserResume | null | undefined;
  onUpdate: (resume: UserResume | null) => void;
}

export function ResumeUploader({ resume, onUpdate }: ResumeUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcriptText, setTranscriptText] = useState(resume?.extractedText || "");
  const [isSavingTranscript, setIsSavingTranscript] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/profile/resume", {
        method: "POST",
        body: formData
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process resume file");
      }

      onUpdate(data.resume);
      setTranscriptText(data.resume.extractedText);
    } catch (err: any) {
      setErrorMsg(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    if (!confirm("Are you sure you want to remove your uploaded resume?")) return;
    try {
      await fetch("/api/profile/resume", { method: "DELETE" });
      onUpdate(null);
      setTranscriptText("");
      setShowTranscript(false);
    } catch (err: any) {
      setErrorMsg("Failed to remove resume");
    }
  };

  const handleSaveTranscript = async () => {
    setIsSavingTranscript(true);
    try {
      const res = await fetch("/api/profile/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extractedText: transcriptText })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onUpdate(data.resume);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch (err: any) {
      setErrorMsg("Failed to save transcript updates");
    } finally {
      setIsSavingTranscript(false);
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Resume Document & AI Index</h3>
            <p className="text-xs text-slate-400">Upload your PDF or text resume so the AI can analyze your full work history</p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.docx,.md"
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upload Zone / Active Resume View */}
      {!resume ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-800 hover:border-blue-500/60 rounded-2xl p-8 text-center bg-slate-950/40 hover:bg-blue-500/5 transition-all cursor-pointer group"
        >
          <div className="h-12 w-12 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
            <Upload className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-bold text-white group-hover:text-blue-300 transition-colors">
            {isUploading ? "Reading and parsing resume..." : "Click or Drag & Drop to Upload Resume"}
          </h4>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Supports PDF, TXT, DOCX, and Markdown formats. Automatically parses your past projects, stack, and responsibilities.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20">
            <Upload className="h-4 w-4" />
            <span>Select Resume File</span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                <FileText className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-white truncate max-w-[280px]">
                    {resume.fileName}
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 shrink-0">
                    <CheckCircle2 className="h-3 w-3" />
                    AI Indexed
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {(resume.fileSize / 1024).toFixed(1)} KB • Uploaded {new Date(resume.uploadedAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
              >
                {isUploading ? "Uploading..." : "Replace"}
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                title="Remove resume"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Collapsible Transcript Viewer / Editor */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setShowTranscript(!showTranscript);
                if (!showTranscript) setTranscriptText(resume.extractedText);
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-900/50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-400" />
                Extracted Resume Transcript ({resume.extractedText?.length || 0} characters)
              </span>
              {showTranscript ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showTranscript && (
              <div className="p-4 border-t border-slate-800/80 space-y-3">
                <p className="text-[11px] text-slate-400">
                  You can edit or add missing details to your extracted transcript. The AI agent and Job Fit Analyzer read this directly during job evaluations.
                </p>
                <textarea
                  rows={8}
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  className="w-full p-3 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500 resize-y"
                />
                <div className="flex items-center justify-between">
                  {saveSuccess && (
                    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Saved transcript updates!
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveTranscript}
                    disabled={isSavingTranscript}
                    className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isSavingTranscript ? "Saving..." : "Save Changes"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
