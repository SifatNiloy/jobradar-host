"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileUp, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { ResumeDocument, ResumeFormat } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Segmented, Switch } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/** Upload a current resume: it becomes an editable document and can also feed the career profile. */
export function UploadResume({
  onImported,
  defaultFormat = "resume",
  submitLabel = "Upload and make editable",
}: {
  onImported: (doc: ResumeDocument) => void;
  defaultFormat?: ResumeFormat;
  submitLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<ResumeFormat>(defaultFormat);
  const [addToProfile, setAddToProfile] = useState(true);
  const [dragging, setDragging] = useState(false);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(pdf|docx|txt|md)$/i.test(f.name)) return void toast.error("Only PDF, DOCX, TXT and MD files are supported");
    setFile(f);
  };

  const upload = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.set("file", file!);
      form.set("format", format);
      form.set("addToProfile", addToProfile ? "1" : "0");
      const res = await fetch("/api/resume/documents/import", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Upload failed");
      return body as { document: ResumeDocument; usedAI: boolean; linksFound: number };
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["resume-docs"] });
      queryClient.invalidateQueries({ queryKey: ["resume-career"] });
      toast.success(
        r.usedAI
          ? `Resume imported${r.linksFound ? ` with ${r.linksFound} clickable link${r.linksFound === 1 ? "" : "s"}` : ""}. Check it against your original.`
          : "Imported without AI: the text was split by headings, so please tidy it up."
      );
      setFile(null);
      onImported(r.document);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Upload failed"),
  });

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragging ? "border-accent bg-accent/8" : "border-line hover:border-line-strong hover:bg-surface-2/50"
        )}
      >
        {file ? <FileUp className="h-6 w-6 text-accent" /> : <UploadCloud className="h-6 w-6 text-fg-subtle" />}
        <span className="mt-1.5 text-sm font-medium text-fg">{file ? file.name : "Drop your current resume here or click to browse"}</span>
        <span className="mt-0.5 text-xs text-fg-muted">PDF or Word keeps your clickable links. Up to 8 MB.</span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        className="hidden"
        aria-label="Resume file"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          value={format}
          onChange={setFormat}
          size="sm"
          options={[
            { id: "resume", label: "Resume" },
            { id: "cv", label: "CV" },
          ]}
        />
        <Switch checked={addToProfile} onChange={setAddToProfile} label={<span className="text-sm">Also add to my career profile</span>} />
        <Button variant="primary" className="ml-auto" disabled={!file} loading={upload.isPending} onClick={() => upload.mutate()}>
          {upload.isPending ? "Reading your resume…" : submitLabel}
        </Button>
      </div>
      {upload.isPending && <p className="text-xs text-fg-muted">This can take up to a minute.</p>}
    </div>
  );
}
