import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LevelFormat,
  Packer,
  Paragraph,
  ParagraphChild,
  TabStopType,
  TextRun,
  convertMillimetersToTwip,
} from "docx";
import { ResumeDocument, ResumeEntry, ResumeSection } from "@/types/resume";
import { FONTS, getTemplate } from "@/lib/resume/templates";
import { dateRange, linkText, parseInline } from "@/lib/resume/text";

/**
 * Word export. Mirrors the on-screen template as closely as Word allows while keeping the
 * document ATS-friendly: one column, real headings, bullet lists, and live hyperlinks.
 */

const PAPER = {
  a4: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) },
  letter: { width: convertMillimetersToTwip(215.9), height: convertMillimetersToTwip(279.4) },
};

export async function renderResumeDocx(doc: ResumeDocument): Promise<Buffer> {
  const d = doc.design;
  const tpl = getTemplate(d.template);
  const font = FONTS[d.fontFamily]?.docx || "Calibri";
  const size = Math.round(d.fontSize * 2); // half-points
  const accent = d.accentColor.replace("#", "");
  const margin = convertMillimetersToTwip(d.margin);
  const paper = PAPER[d.paper];
  const contentWidth = paper.width - margin * 2;
  const lineSpacing = Math.round(240 * d.lineHeight);
  const sectionSpace = Math.round(d.sectionSpacing * 20);
  const center = d.headerAlign === "center";

  const runs = (text: string, opts: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}): ParagraphChild[] =>
    parseInline(text).map((t) =>
      t.type === "link"
        ? new ExternalHyperlink({
            link: t.url,
            children: [new TextRun({ text: t.text, style: "Hyperlink", size: opts.size, font })],
          })
        : new TextRun({ text: t.text, bold: opts.bold || t.type === "bold", italics: opts.italics, color: opts.color, size: opts.size, font })
    );

  const children: Paragraph[] = [];

  // Header
  const b = doc.basics;
  children.push(
    new Paragraph({
      alignment: center ? AlignmentType.CENTER : AlignmentType.START,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: tpl.nameCase === "upper" ? b.name.toUpperCase() : b.name,
          bold: true,
          size: Math.round(size * tpl.nameScale),
          color: tpl.headlineStyle === "accent" && tpl.id === "modern" ? accent : undefined,
          font,
        }),
      ],
    })
  );
  if (b.headline) {
    children.push(
      new Paragraph({
        alignment: center ? AlignmentType.CENTER : AlignmentType.START,
        spacing: { after: 40 },
        children: [new TextRun({ text: b.headline, size: Math.round(size * 1.1), color: tpl.headlineStyle === "accent" ? accent : "555555", font })],
      })
    );
  }
  const contact: ParagraphChild[] = [];
  const pushSep = () => contact.length && contact.push(new TextRun({ text: "  |  ", color: "888888", size, font }));
  for (const item of [b.email, b.phone, b.location].filter(Boolean)) {
    pushSep();
    if (item === b.email) {
      contact.push(new ExternalHyperlink({ link: `mailto:${b.email}`, children: [new TextRun({ text: b.email, style: "Hyperlink", size, font })] }));
    } else {
      contact.push(new TextRun({ text: item, size, font }));
    }
  }
  for (const link of b.links) {
    pushSep();
    contact.push(new ExternalHyperlink({ link: link.url, children: [new TextRun({ text: linkText(link, d.linkStyle), style: "Hyperlink", size, font })] }));
  }
  if (contact.length) {
    children.push(new Paragraph({ alignment: center ? AlignmentType.CENTER : AlignmentType.START, spacing: { after: sectionSpace }, children: contact }));
  }

  const heading = (title: string) =>
    new Paragraph({
      spacing: { before: sectionSpace, after: 60 },
      keepNext: true,
      border:
        tpl.sectionTitle === "rule" || tpl.sectionTitle === "accent-rule" || tpl.sectionTitle === "underline"
          ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: tpl.sectionTitle === "rule" ? "444444" : accent, space: 2 } }
          : tpl.sectionTitle === "bar"
            ? { left: { style: BorderStyle.SINGLE, size: 18, color: accent, space: 6 } }
            : undefined,
      children: [
        new TextRun({
          text: tpl.sectionTitle === "caps" || tpl.sectionTitle === "rule" || tpl.sectionTitle === "bar" ? title.toUpperCase() : title,
          bold: true,
          size: Math.round(size * 1.1),
          color: tpl.sectionTitle === "rule" || tpl.sectionTitle === "caps" ? "222222" : accent,
          font,
        }),
      ],
    });

  const entryHead = (e: ResumeEntry): Paragraph[] => {
    const dates = dateRange(e, d.dateFormat);
    const left: ParagraphChild[] = [new TextRun({ text: e.title, bold: true, size, font })];
    if (e.organization && tpl.orgStyle === "same-line") left.push(new TextRun({ text: ` — ${e.organization}`, size, font }));
    if (e.url) {
      left.push(new TextRun({ text: "  ", size, font }));
      left.push(new ExternalHyperlink({ link: e.url, children: [new TextRun({ text: e.urlLabel || "Link", style: "Hyperlink", size, font })] }));
    }
    const rightText = [tpl.orgStyle === "same-line" ? e.location : "", dates].filter(Boolean).join("  ·  ");
    const paras: Paragraph[] = [
      new Paragraph({
        keepNext: true,
        spacing: { before: 80, after: 0, line: lineSpacing },
        tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
        children: [...left, ...(rightText ? [new TextRun({ text: `\t${rightText}`, size, color: "555555", font })] : [])],
      }),
    ];
    if (e.organization && tpl.orgStyle === "next-line") {
      paras.push(
        new Paragraph({
          keepNext: true,
          spacing: { after: 0, line: lineSpacing },
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
          children: [
            new TextRun({ text: e.organization, italics: true, size, font }),
            ...(e.location ? [new TextRun({ text: `\t${e.location}`, size, color: "555555", font })] : []),
          ],
        })
      );
    }
    if (e.summary) paras.push(new Paragraph({ spacing: { after: 20, line: lineSpacing }, children: runs(e.summary, { italics: true, size }) }));
    for (const bullet of e.bullets.filter(Boolean)) {
      paras.push(new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 0, line: lineSpacing }, children: runs(bullet, { size }) }));
    }
    if (tpl.showTags && e.tags?.length) {
      paras.push(
        new Paragraph({
          spacing: { after: 0, line: lineSpacing },
          children: [new TextRun({ text: "Tech: ", bold: true, size, font }), new TextRun({ text: e.tags.join(", "), size, font })],
        })
      );
    }
    return paras;
  };

  const sectionBody = (s: ResumeSection): Paragraph[] => {
    const out: Paragraph[] = [];
    if (s.text) {
      for (const para of s.text.split(/\n{2,}/)) {
        out.push(new Paragraph({ spacing: { after: 60, line: lineSpacing }, children: runs(para.replace(/\n/g, " "), { size }) }));
      }
    }
    for (const e of s.entries || []) out.push(...entryHead(e));
    if (s.skillGroups?.length) {
      if (tpl.skillsStyle === "inline" && s.skillGroups.length > 0) {
        for (const g of s.skillGroups) {
          out.push(
            new Paragraph({
              spacing: { after: 20, line: lineSpacing },
              children: [new TextRun({ text: g.name ? `${g.name}: ` : "", bold: true, size, font }), new TextRun({ text: g.skills.join(" · "), size, font })],
            })
          );
        }
      } else {
        for (const g of s.skillGroups) {
          out.push(
            new Paragraph({
              spacing: { after: 20, line: lineSpacing },
              children: [new TextRun({ text: g.name ? `${g.name}: ` : "", bold: true, size, font }), new TextRun({ text: g.skills.join(", "), size, font })],
            })
          );
        }
      }
    }
    if (s.items?.length) {
      if (s.kind === "languages" || s.kind === "interests") {
        out.push(new Paragraph({ spacing: { after: 20, line: lineSpacing }, children: runs(s.items.join(" · "), { size }) }));
      } else {
        for (const item of s.items) {
          out.push(new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 0, line: lineSpacing }, children: runs(item, { size }) }));
        }
      }
    }
    return out;
  };

  for (const s of doc.sections.filter((x) => x.visible)) {
    const body = sectionBody(s);
    if (body.length === 0) continue;
    children.push(heading(s.title), ...body);
  }

  const document = new Document({
    creator: b.name || "JobRadar",
    title: `${b.name} — ${doc.target.jobTitle}`,
    styles: {
      default: { document: { run: { font, size }, paragraph: { spacing: { line: lineSpacing } } } },
      characterStyles: [
        { id: "Hyperlink", name: "Hyperlink", basedOn: "DefaultParagraphFont", run: { color: accent === "1f2937" ? "1D4ED8" : accent, underline: {} } },
      ],
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: tpl.bullet,
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: convertMillimetersToTwip(5), hanging: convertMillimetersToTwip(3.5) } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { size: paper, margin: { top: margin, bottom: margin, left: margin, right: margin } } },
        children,
      },
    ],
  });

  return Packer.toBuffer(document);
}
