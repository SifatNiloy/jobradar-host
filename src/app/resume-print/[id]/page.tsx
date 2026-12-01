"use client";

import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ResumeDocument } from "@/types/resume";
import { ResumePaper } from "@/components/resume/resume-paper";

const PAGE_SIZE = { a4: "A4", letter: "letter" } as const;

function PrintView({ id }: { id: string }) {
  const params = useSearchParams();
  const auto = params.get("auto") === "1";
  const [doc, setDoc] = useState<ResumeDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/resume/documents/${encodeURIComponent(id)}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error || "Not found");
        setDoc(body.document);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    if (!doc) return;
    const kind = doc.format === "cv" ? "CV" : "Resume";
    // The browser uses the page title as the default PDF file name.
    document.title = [doc.basics.name, doc.target.jobTitle, kind].filter(Boolean).join(" - ");
    if (!auto) return;
    const t = setTimeout(() => {
      void document.fonts.ready.then(() => window.print());
    }, 400);
    return () => clearTimeout(t);
  }, [doc, auto]);

  if (error) return <p style={{ padding: 24, fontFamily: "sans-serif" }}>Could not load the resume: {error}</p>;
  if (!doc) return <p style={{ padding: 24, fontFamily: "sans-serif", color: "#666" }}>Preparing your document…</p>;

  return (
    <>
      <style>{`
        @page { size: ${PAGE_SIZE[doc.design.paper]}; margin: ${doc.design.marginY}mm ${doc.design.margin}mm; }
        html, body { background: #e5e7eb; }
        @media print { html, body { background: #fff !important; } .print-sheet { box-shadow: none !important; margin: 0 !important; width: auto !important; padding: 0 !important; } }
      `}</style>
      <div
        className="no-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          display: "flex",
          gap: 12,
          alignItems: "center",
          justifyContent: "center",
          padding: "10px 16px",
          background: "#111827",
          color: "#f9fafb",
          fontFamily: "system-ui, sans-serif",
          fontSize: 13,
        }}
      >
        <span>
          In the print dialog choose <strong>Save as PDF</strong> and keep margins on <strong>Default</strong>. The PDF
          keeps real, selectable text and clickable links, which is what ATS systems need.
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          style={{ background: "#3b63f3", color: "#fff", border: 0, borderRadius: 8, padding: "6px 14px", fontWeight: 600, cursor: "pointer" }}
        >
          Print / Save as PDF
        </button>
      </div>
      <div
        className="print-sheet"
        style={{
          width: doc.design.paper === "letter" ? "215.9mm" : "210mm",
          margin: "24px auto",
          padding: `${doc.design.marginY}mm ${doc.design.margin}mm`,
          background: "#fff",
          boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
          boxSizing: "border-box",
        }}
      >
        <ResumePaper doc={doc} mode="print" />
      </div>
    </>
  );
}

export default function ResumePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense fallback={null}>
      <PrintView id={id} />
    </Suspense>
  );
}
