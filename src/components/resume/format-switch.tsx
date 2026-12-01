"use client";

import { useState } from "react";
import { CareerProfile, ResumeDocument, ResumeFormat, ResumeSection } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/overlay";
import { assembleSections, withCvDetails } from "@/lib/resume/assemble";
import { entryKey } from "@/lib/resume/links";
import { DEFAULT_ORDER, defaultTemplate, designForTemplate, getTemplate } from "@/lib/resume/templates";

/**
 * Adds everything the career profile holds that the document does not: missing entries and missing
 * sections, plus empty CV sections (personal details, references, declaration) ready to fill in.
 */
function expandForCv(doc: ResumeDocument, career: CareerProfile): ResumeSection[] {
  const full = assembleSections(career, { format: "cv", templateId: defaultTemplate("cv") });
  // Checked across sections: a project may sit under the other project heading in this document.
  const have = new Set(doc.sections.flatMap((s) => (s.entries || []).map((e) => entryKey(s.kind, e))));
  const missing = (s: ResumeSection) => (s.entries || []).filter((e) => !have.has(entryKey(s.kind, e)));
  const sections = doc.sections.map((s) => {
    const source = full.find((f) => f.kind === s.kind);
    if (!source?.entries || !s.entries) return s;
    return { ...s, entries: [...s.entries, ...missing(source)] };
  });
  for (const extra of full) {
    if (sections.some((s) => s.kind === extra.kind)) continue;
    if (!extra.entries) sections.push(extra);
    else if (missing(extra).length) sections.push({ ...extra, entries: missing(extra) });
  }
  const rank = (s: ResumeSection) => {
    const i = DEFAULT_ORDER.cv.indexOf(s.kind);
    return i === -1 ? DEFAULT_ORDER.cv.length - 3.5 : i;
  };
  return withCvDetails(sections).sort((a, b) => rank(a) - rank(b));
}

const CV_ONLY = new Set(["personal", "references", "declaration", "interests"]);

export function FormatSwitchDialog({
  target,
  doc,
  career,
  onClose,
  onApply,
}: {
  target: ResumeFormat | null;
  doc: ResumeDocument;
  career: CareerProfile | null;
  onClose: () => void;
  onApply: (doc: ResumeDocument) => void;
}) {
  const [layout, setLayout] = useState(true);
  const [content, setContent] = useState(true);
  const toCv = target === "cv";

  const apply = () => {
    if (!target) return;
    let next: ResumeDocument = { ...doc, format: target };
    if (layout) {
      const template = defaultTemplate(target);
      next.design = designForTemplate(template, { ...doc.design, showPhoto: getTemplate(template).cvOnly });
    }
    if (content) {
      if (toCv) {
        if (career) next = { ...next, sections: expandForCv(doc, career) };
        if (career?.basics.photo && !next.basics.photo) next = { ...next, basics: { ...next.basics, photo: career.basics.photo } };
      } else {
        next = { ...next, sections: next.sections.map((s) => (CV_ONLY.has(s.kind) ? { ...s, visible: false } : s)) };
      }
    }
    onApply(next);
    onClose();
  };

  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      side="center"
      widthClass="max-w-md"
      title={toCv ? "Turn this into a CV" : "Turn this into a resume"}
      description={
        toCv
          ? "A CV is longer and more detailed. You can undo this with Ctrl+Z."
          : "A resume fits on one page. You can undo this with Ctrl+Z."
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={apply}>
            {toCv ? "Make it a CV" : "Make it a resume"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-5 py-4">
        <Switch
          checked={layout}
          onChange={setLayout}
          label={<span className="text-sm">{toCv ? "Use the CV layout with photo" : "Use the one-page resume layout"}</span>}
        />
        <Switch
          checked={content}
          onChange={setContent}
          label={
            <span className="text-sm">
              {toCv
                ? "Add everything from my career profile, plus Personal Details, References and Declaration"
                : "Hide CV-only sections (personal details, references, declaration, interests)"}
            </span>
          }
        />
        <p className="text-xs text-fg-muted">To keep this version as it is, cancel and duplicate it from the Resume builder page first.</p>
      </div>
    </Sheet>
  );
}
