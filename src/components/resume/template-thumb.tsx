"use client";

import { memo, useMemo } from "react";
import { CareerProfile, ResumeDesign, ResumeDocument, ResumeFormat, TemplateId } from "@/types/resume";
import { ResumePaper, MM_TO_PX, PAPER_MM } from "./resume-paper";
import { assembleSections, emptyCareer } from "@/lib/resume/assemble";
import { designForTemplate, getTemplate } from "@/lib/resume/templates";

function sampleCareer(): CareerProfile {
  const c = emptyCareer();
  c.basics = {
    name: "Your Name",
    headline: "Software Engineer",
    email: "you@email.com",
    phone: "+880 1XXX XXXXXX",
    location: "Dhaka, Bangladesh",
    links: [{ id: "l", label: "LinkedIn", url: "https://linkedin.com", kind: "linkedin" }],
  };
  c.summary = "Engineer with experience building reliable web products, collaborating across teams and shipping measurable improvements.";
  c.experience = [
    {
      id: "e1",
      title: "Software Engineer",
      organization: "Company",
      startDate: "2023-01",
      current: true,
      bullets: ["Built and shipped features used by thousands of users", "Improved performance and reliability of core services", "Collaborated with product and QA to deliver on schedule"],
    },
    { id: "e2", title: "Junior Developer", organization: "Startup", startDate: "2021-06", endDate: "2022-12", bullets: ["Developed internal tools that saved hours of manual work", "Wrote tests and documentation"] },
  ];
  c.education = [{ id: "ed", title: "B.Sc. in Computer Science", organization: "University", startDate: "2017", endDate: "2021", bullets: [] }];
  c.skills = [{ id: "s", name: "Skills", skills: ["TypeScript", "Python", "SQL", "Testing", "Communication"] }];
  return c;
}

/** Small live preview of a template, rendered with the user's real data when available. */
export const TemplateThumb = memo(TemplateThumbView, (a, b) => {
  // Re-render only when something the thumbnail shows changes, not on every slider move.
  const look = (p: ThumbProps) => {
    if (!p.doc) return [];
    const d = p.doc.design;
    // Choices that survive a template change, so every thumbnail shows them.
    const kept = [d.paper, d.linkColor, d.showPhoto, d.projectPlacement, d.showProjectCompany, d.hiddenContact.join(), d.contactSeparator, d.linksOwnLine];
    return [p.doc.basics, p.doc.sections, kept.join("/"), p.doc.format];
  };
  const [x, y] = [look(a), look(b)];
  return (
    a.templateId === b.templateId &&
    a.format === b.format &&
    a.scale === b.scale &&
    a.career === b.career &&
    x.length === y.length &&
    x.every((v, i) => v === y[i])
  );
});

interface ThumbProps {
  career?: CareerProfile;
  templateId: TemplateId;
  format: ResumeFormat;
  doc?: ResumeDocument;
  scale?: number;
}

function TemplateThumbView({
  career,
  templateId,
  format,
  doc: sourceDoc,
  scale = 0.2,
}: {
  career?: CareerProfile;
  templateId: TemplateId;
  format: ResumeFormat;
  /** When given, the thumbnail shows this document's content in the template. */
  doc?: ResumeDocument;
  scale?: number;
}) {
  const doc = useMemo<ResumeDocument>(() => {
    const now = new Date().toISOString();
    if (sourceDoc) {
      const design: ResumeDesign = designForTemplate(templateId, sourceDoc.design);
      return { ...sourceDoc, design };
    }
    const base = career || emptyCareer();
    const sample = base.experience.length || base.education.length ? base : sampleCareer();
    return {
      id: "preview",
      name: "preview",
      format,
      target: { jobTitle: "" },
      basics: sample.basics.name ? sample.basics : { ...sample.basics, name: "Your Name", headline: "Your Headline" },
      sections: assembleSections(sample, { format, templateId }),
      design: designForTemplate(templateId, { showPhoto: Boolean(getTemplate(templateId).cvOnly) }),
      generatedBy: "blank",
      createdAt: now,
      updatedAt: now,
    };
  }, [career, templateId, format, sourceDoc]);

  const w = PAPER_MM.a4.w * MM_TO_PX;
  const h = PAPER_MM.a4.h * MM_TO_PX;
  return (
    <div className="overflow-hidden rounded-md bg-white ring-1 ring-black/10" style={{ width: w * scale, height: h * scale }} aria-hidden>
      <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: w, pointerEvents: "none" }}>
        <ResumePaper doc={doc} inert />
      </div>
    </div>
  );
}
