import { CSSProperties, Fragment, forwardRef } from "react";
import { ResumeDocument, ResumeEntry, ResumeSection } from "@/types/resume";
import { FONTS, TemplateStyle, getTemplate } from "@/lib/resume/templates";
import { dateRange, linkText, parseInline } from "@/lib/resume/text";

/**
 * Renders a resume as ATS-friendly semantic HTML: one column, h1/h2 headings, real lists and
 * real <a> links. Used for the live preview, template thumbnails and the print/PDF page, so the
 * PDF is exactly what the preview shows. Styles are inline so they are independent of the app theme.
 */

export const MM_TO_PX = 96 / 25.4;
export const PAPER_MM = { a4: { w: 210, h: 297 }, letter: { w: 215.9, h: 279.4 } } as const;

const TEXT = "#1a1a1a";
const MUTED = "#4b5563";

function Inline({ text, linkColor }: { text: string; linkColor: string }) {
  return (
    <>
      {parseInline(text).map((t, i) =>
        t.type === "link" ? (
          <a key={i} href={t.url} style={{ color: linkColor, textDecoration: "underline", textUnderlineOffset: "2px" }}>
            {t.text}
          </a>
        ) : t.type === "bold" ? (
          <strong key={i}>{t.text}</strong>
        ) : (
          <Fragment key={i}>{t.text}</Fragment>
        )
      )}
    </>
  );
}

function sectionTitleStyle(tpl: TemplateStyle, accent: string, fs: number): CSSProperties {
  const base: CSSProperties = { fontSize: `${fs * 1.08}pt`, fontWeight: 700, margin: 0, lineHeight: 1.2 };
  switch (tpl.sectionTitle) {
    case "rule":
      return { ...base, textTransform: "uppercase", letterSpacing: "0.08em", color: TEXT, borderBottom: `1px solid ${TEXT}`, paddingBottom: "2px" };
    case "accent-rule":
      return { ...base, color: accent, borderBottom: `1.5px solid ${accent}`, paddingBottom: "2px" };
    case "bar":
      return { ...base, textTransform: "uppercase", letterSpacing: "0.06em", color: TEXT, borderLeft: `3px solid ${accent}`, paddingLeft: "6px" };
    case "caps":
      return { ...base, fontSize: `${fs * 0.98}pt`, textTransform: "uppercase", letterSpacing: "0.1em", color: TEXT, borderBottom: "0.75px solid #9ca3af", paddingBottom: "1px" };
    case "underline":
    default:
      return { ...base, color: accent, borderBottom: "1px solid #d1d5db", paddingBottom: "2px" };
  }
}

function Entry({ entry, doc, tpl, linkColor }: { entry: ResumeEntry; doc: ResumeDocument; tpl: TemplateStyle; linkColor: string }) {
  const d = doc.design;
  const dates = dateRange(entry, d.dateFormat);
  const metaRight = [tpl.orgStyle === "same-line" ? entry.location : "", tpl.dateStyle === "right" ? dates : ""].filter(Boolean).join("  ·  ");
  const bullets = entry.bullets.filter((b) => b.trim());

  return (
    <div style={{ breakInside: "avoid", pageBreakInside: "avoid", marginTop: `${d.sectionSpacing * 0.45}pt` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontWeight: 700 }}>{entry.title}</strong>
          {entry.organization && tpl.orgStyle === "same-line" && <span> — {entry.organization}</span>}
          {tpl.dateStyle === "inline" && dates && <span style={{ color: MUTED }}> ({dates})</span>}
          {entry.url && (
            <>
              {" "}
              <a href={entry.url} style={{ color: linkColor, textDecoration: "underline", textUnderlineOffset: "2px", fontSize: "0.92em" }}>
                {entry.urlLabel || (doc.design.linkStyle === "url" ? entry.url.replace(/^https?:\/\/(www\.)?/, "") : "Link")}
              </a>
            </>
          )}
        </div>
        {metaRight && <div style={{ whiteSpace: "nowrap", color: MUTED, fontSize: "0.95em" }}>{metaRight}</div>}
      </div>
      {entry.organization && tpl.orgStyle === "next-line" && (
        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
          <em style={{ color: "#374151" }}>{entry.organization}</em>
          {entry.location && <span style={{ color: MUTED, fontSize: "0.95em", whiteSpace: "nowrap" }}>{entry.location}</span>}
        </div>
      )}
      {entry.summary && (
        <div style={{ color: "#374151", fontStyle: "italic" }}>
          <Inline text={entry.summary} linkColor={linkColor} />
        </div>
      )}
      {bullets.length > 0 && (
        <ul style={{ margin: "1.5pt 0 0", paddingLeft: "1.15em", listStyleType: `"${tpl.bullet}  "` }}>
          {bullets.map((b, i) => (
            <li key={i} style={{ marginTop: "1pt", paddingLeft: "0.1em" }}>
              <Inline text={b} linkColor={linkColor} />
            </li>
          ))}
        </ul>
      )}
      {tpl.showTags && entry.tags && entry.tags.length > 0 && (
        <div style={{ marginTop: "1.5pt", color: "#374151" }}>
          <strong>Tech:</strong> {entry.tags.join(", ")}
        </div>
      )}
    </div>
  );
}

function SectionBody({ section, doc, tpl, linkColor }: { section: ResumeSection; doc: ResumeDocument; tpl: TemplateStyle; linkColor: string }) {
  const sep = tpl.skillsStyle === "inline" ? " · " : ", ";
  return (
    <>
      {section.text &&
        section.text.split(/\n{2,}/).map((para, i) => (
          <p key={i} style={{ margin: `${i === 0 ? 3 : 4}pt 0 0` }}>
            <Inline text={para.replace(/\n/g, " ")} linkColor={linkColor} />
          </p>
        ))}
      {section.entries?.map((e) => <Entry key={e.id} entry={e} doc={doc} tpl={tpl} linkColor={linkColor} />)}
      {section.skillGroups && section.skillGroups.length > 0 && (
        <div style={{ marginTop: "3pt" }}>
          {section.skillGroups.map((g) => (
            <div key={g.id} style={{ marginTop: "1pt" }}>
              {g.name && <strong>{g.name}: </strong>}
              {g.skills.join(sep)}
            </div>
          ))}
        </div>
      )}
      {section.items && section.items.length > 0 && (
        section.kind === "languages" || section.kind === "interests" ? (
          <p style={{ margin: "3pt 0 0" }}>
            {section.items.map((item, i) => (
              <Fragment key={i}>
                {i > 0 && " · "}
                <Inline text={item} linkColor={linkColor} />
              </Fragment>
            ))}
          </p>
        ) : (
          <ul style={{ margin: "3pt 0 0", paddingLeft: "1.15em", listStyleType: `"${tpl.bullet}  "` }}>
            {section.items.map((item, i) => (
              <li key={i} style={{ marginTop: "1pt" }}>
                <Inline text={item} linkColor={linkColor} />
              </li>
            ))}
          </ul>
        )
      )}
    </>
  );
}

function isEmpty(s: ResumeSection) {
  return !s.text?.trim() && !s.entries?.length && !s.skillGroups?.some((g) => g.skills.length) && !s.items?.length;
}

export interface ResumePaperProps {
  doc: ResumeDocument;
  /** "screen" adds page padding and width; "print" leaves margins to @page. */
  mode?: "screen" | "print";
  className?: string;
}

export const ResumePaper = forwardRef<HTMLElement, ResumePaperProps>(function ResumePaper({ doc, mode = "screen", className }, ref) {
  const d = doc.design;
  const tpl = getTemplate(d.template);
  const fs = d.fontSize;
  const accent = d.accentColor;
  const linkColor = accent.toLowerCase() === "#1f2937" || accent.toLowerCase() === "#334155" ? "#1d4ed8" : accent;
  const paper = PAPER_MM[d.paper];
  const center = d.headerAlign === "center";
  const b = doc.basics;

  const contactParts: React.ReactNode[] = [];
  if (b.email) contactParts.push(<a key="email" href={`mailto:${b.email}`} style={{ color: "inherit", textDecoration: "none" }}>{b.email}</a>);
  if (b.phone) contactParts.push(<a key="phone" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} style={{ color: "inherit", textDecoration: "none" }}>{b.phone}</a>);
  if (b.location) contactParts.push(<span key="loc">{b.location}</span>);
  for (const l of b.links) {
    contactParts.push(
      <a key={l.id} href={l.url} style={{ color: linkColor, textDecoration: "underline", textUnderlineOffset: "2px" }}>
        {linkText(l, d.linkStyle)}
      </a>
    );
  }

  const style: CSSProperties = {
    fontFamily: FONTS[d.fontFamily]?.css || FONTS.calibri.css,
    fontSize: `${fs}pt`,
    lineHeight: d.lineHeight,
    color: TEXT,
    background: "#ffffff",
    boxSizing: "border-box",
    ...(mode === "screen" ? { width: `${paper.w}mm`, minHeight: `${paper.h}mm`, padding: `${d.margin}mm` } : { width: "100%" }),
  };

  return (
    <article ref={ref} className={`resume-paper ${className || ""}`} style={style}>
      <header style={{ textAlign: center ? "center" : "left" }}>
        <h1
          style={{
            margin: 0,
            fontSize: `${fs * tpl.nameScale}pt`,
            fontWeight: 700,
            lineHeight: 1.1,
            letterSpacing: tpl.nameCase === "upper" ? "0.04em" : "-0.01em",
            textTransform: tpl.nameCase === "upper" ? "uppercase" : "none",
            color: tpl.id === "modern" || tpl.id === "technical" ? accent : TEXT,
          }}
        >
          {b.name || "Your Name"}
        </h1>
        {b.headline && (
          <p style={{ margin: "3pt 0 0", fontSize: `${fs * 1.1}pt`, color: tpl.headlineStyle === "accent" ? accent : MUTED }}>{b.headline}</p>
        )}
        {contactParts.length > 0 && (
          <p style={{ margin: "4pt 0 0", color: MUTED, fontSize: `${fs * 0.95}pt`, display: "flex", flexWrap: "wrap", gap: "2px 0", justifyContent: center ? "center" : "flex-start" }}>
            {contactParts.map((part, i) => (
              <span key={i} style={{ whiteSpace: "nowrap" }}>
                {i > 0 && <span style={{ margin: "0 6px", color: "#9ca3af" }}>|</span>}
                {part}
              </span>
            ))}
          </p>
        )}
      </header>

      {doc.sections
        .filter((s) => s.visible && !isEmpty(s))
        .map((s) => (
          <section key={s.id} style={{ marginTop: `${d.sectionSpacing}pt` }}>
            <h2 style={{ ...sectionTitleStyle(tpl, accent, fs), breakAfter: "avoid", pageBreakAfter: "avoid" }}>{s.title}</h2>
            <SectionBody section={s} doc={doc} tpl={tpl} linkColor={linkColor} />
          </section>
        ))}
    </article>
  );
});
