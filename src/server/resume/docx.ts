import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ParagraphChild,
  ShadingType,
  TabStopType,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  VerticalPositionAlign,
  VerticalPositionRelativeFrom,
  convertMillimetersToTwip,
} from "docx";
import { ResumeDocument, ResumeEntry } from "@/types/resume";
import { FONTS, getTemplate } from "@/lib/resume/templates";
import { ORG_SEPARATORS, luminance, resolvedLinkColor, tint } from "@/lib/resume/design";
import { dateRange, linkText, parseInline, printableItems, shortUrl } from "@/lib/resume/text";
import { PrintEntry, PrintSection, headerContent, printableSections } from "@/lib/resume/layout";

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
  const marginY = convertMillimetersToTwip(d.marginY);
  const pt = (v: number) => Math.max(0, Math.round(v * 20));
  const paper = PAPER[d.paper];
  const contentWidth = paper.width - margin * 2;
  const lineSpacing = Math.round(240 * d.lineHeight);
  const sectionSpace = Math.round(d.sectionSpacing * 20);
  const center = d.headerAlign === "center" && d.headerStyle !== "split";
  const hex = (c: string) => c.replace("#", "").toUpperCase();
  const linkColor = hex(resolvedLinkColor(d) || "#1a1a1a");
  const solid = d.headerStyle === "solid";
  const onSolid = solid ? (luminance(d.accentColor) > 0.45 ? "1A1A1A" : "FFFFFF") : undefined;
  const headerFill =
    solid ? hex(d.accentColor) : d.headerStyle === "band" ? hex(tint(d.accentColor, 0.09)) : undefined;
  const headerShading = headerFill ? { type: ShadingType.CLEAR, color: "auto", fill: headerFill } : undefined;
  // Timeline layout: dates in a column on the left, everything else indented past it.
  const shift = d.datePlacement === "left" ? convertMillimetersToTwip(31) : 0;

  const hyperlink = (url: string, text: string, opts: { italics?: boolean; color?: string } = {}) =>
    new ExternalHyperlink({
      link: url,
      children: [new TextRun({ text, style: "Hyperlink", size, font, italics: opts.italics, color: opts.color })],
    });

  const runs = (text: string, opts: { bold?: boolean; italics?: boolean; color?: string } = {}): ParagraphChild[] =>
    parseInline(text).flatMap((t): ParagraphChild[] =>
      t.type === "link"
        ? [hyperlink(t.url, t.text)]
        : t.text
            .split("\n")
            .map((line, i) => new TextRun({ text: line, break: i ? 1 : undefined, bold: opts.bold || t.type === "bold", italics: opts.italics, color: opts.color, size, font }))
    );

  const children: Paragraph[] = [];

  // Header
  const b = { ...doc.basics, ...headerContent(doc.basics, d) };
  const photo = d.showPhoto && b.photo ? b.photo.match(/^data:image\/(png|jpeg);base64,(.+)$/) : null;
  const photoRun = photo
    ? new ImageRun({
        type: photo[1] === "png" ? "png" : "jpg",
        data: Buffer.from(photo[2], "base64"),
        transformation: { width: Math.round(d.photoSize * 3.78), height: Math.round(d.photoSize * 1.25 * 3.78) },
        floating: {
          horizontalPosition: {
            relative: HorizontalPositionRelativeFrom.MARGIN,
            align: d.photoSide === "left" ? HorizontalPositionAlign.LEFT : HorizontalPositionAlign.RIGHT,
          },
          verticalPosition: { relative: VerticalPositionRelativeFrom.MARGIN, align: VerticalPositionAlign.TOP },
          wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.BOTH_SIDES },
          margins: { left: 120000, right: 120000, bottom: 60000 },
        },
      })
    : null;
  const headerLines: ParagraphChild[][] = [
    [
      ...(photoRun ? [photoRun] : []),
      new TextRun({
        text: tpl.nameCase === "upper" ? b.name.toUpperCase() : b.name,
        bold: true,
        size: Math.round(size * d.nameScale),
        color: onSolid || (tpl.nameAccent ? accent : undefined),
        font,
      }),
    ],
  ];
  if (b.headline) {
    headerLines.push([
      new TextRun({ text: b.headline, size: Math.round(size * 1.1), color: onSolid || (tpl.headlineStyle === "accent" ? accent : "555555"), font }),
    ]);
  }
  let contact: ParagraphChild[] = [];
  const contactColor = onSolid || "555555";
  const pushSep = () => contact.length && contact.push(new TextRun({ text: `  ${d.contactSeparator}  `, color: onSolid || "888888", size, font }));
  for (const item of [b.email, b.phone, b.location].filter(Boolean)) {
    pushSep();
    if (item === b.email) contact.push(hyperlink(`mailto:${b.email}`, b.email, { color: contactColor }));
    else contact.push(new TextRun({ text: item, size, font, color: contactColor }));
  }
  if (d.linksOwnLine && contact.length && b.links.length) {
    headerLines.push(contact);
    contact = [];
  }
  for (const link of b.links) {
    pushSep();
    contact.push(hyperlink(link.url, linkText(link, d.linkStyle), { color: onSolid }));
  }
  if (contact.length) headerLines.push(contact);
  headerLines.forEach((kids, i) => {
    // The last header line carries the space below the header and the double rule, if any.
    const last = i === headerLines.length - 1;
    children.push(
      new Paragraph({
        alignment: center ? AlignmentType.CENTER : AlignmentType.START,
        spacing: { after: last ? sectionSpace : 40 },
        shading: headerShading,
        border: last && d.headerStyle === "rule" ? { bottom: { style: BorderStyle.DOUBLE, size: 6, color: accent, space: 6 } } : undefined,
        children: kids,
      })
    );
  });

  const heading = (section: PrintSection) => {
    const hs = d.headingStyle;
    const line = (color: string, sz = 6) => ({ style: BorderStyle.SINGLE, size: sz, color, space: 2 });
    const border =
      hs === "rule"
        ? { bottom: line("444444") }
        : hs === "accent-rule"
          ? { bottom: line(accent, 8) }
          : hs === "underline"
            ? { bottom: line("D1D5DB", 4) }
            : hs === "caps"
              ? { bottom: line("9CA3AF", 4) }
              : hs === "side"
                ? { top: line("D1D5DB", 4) }
                : hs === "bar"
                  ? { left: { style: BorderStyle.SINGLE, size: 18, color: accent, space: 6 } }
                  : undefined;
    return new Paragraph({
      spacing: { before: Math.max(0, sectionSpace + pt(section.spaceBefore || 0)), after: pt(d.headingSpacing) },
      pageBreakBefore: section.pageBreakBefore,
      keepNext: true,
      alignment: hs === "centered" ? AlignmentType.CENTER : undefined,
      shading: hs === "filled" ? { type: ShadingType.CLEAR, color: "auto", fill: hex(tint(d.accentColor, 0.13)) } : undefined,
      border,
      children: [
        new TextRun({
          text: hs === "accent-rule" || hs === "underline" ? section.title : section.title.toUpperCase(),
          bold: true,
          size: Math.round(size * d.headingScale),
          color: ["accent-rule", "underline", "plain", "side"].includes(hs) ? accent : "222222",
          font,
        }),
      ],
    });
  };

  const entryHead = (e: ResumeEntry, index: number): Paragraph[] => {
    const dates = dateRange(e, d.dateFormat);
    const sameLine = (e.orgPlacement || d.orgPlacement) === "same-line";
    const datesBelow = d.datePlacement === "below";
    const org = (italics: boolean): ParagraphChild =>
      e.orgUrl ? hyperlink(e.orgUrl, e.organization!, { italics }) : new TextRun({ text: e.organization, italics, size, font });
    const links: ParagraphChild[] = (e.links || [])
      .filter((l) => l.url)
      .flatMap((l, i) => [
        ...(i ? [new TextRun({ text: " · ", color: "888888", size, font })] : []),
        hyperlink(l.url, d.linkStyle === "url" ? shortUrl(l.url) : l.label),
      ]);
    const right = (text: string) => (text ? [new TextRun({ text: `\t${text}`, size, color: "555555", font })] : []);
    const line = (kids: ParagraphChild[], extra: { before?: number; pageBreakBefore?: boolean; first?: boolean } = {}) =>
      new Paragraph({
        keepNext: true,
        pageBreakBefore: extra.pageBreakBefore,
        spacing: { before: extra.before || 0, after: 0, line: lineSpacing },
        indent: shift ? (extra.first ? { left: shift, hanging: shift } : { left: shift }) : undefined,
        tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
        children: kids,
      });

    const first: ParagraphChild[] = [
      ...(shift ? [new TextRun({ text: `${dates}\t`, size: size - 1, color: "555555", font })] : []),
      new TextRun({ text: e.title, bold: true, size, font }),
    ];
    if (e.organization && sameLine) first.push(new TextRun({ text: ORG_SEPARATORS[d.orgSeparator], size, font }), org(false));
    if (d.datePlacement === "inline" && dates) first.push(new TextRun({ text: ` (${dates})`, color: "555555", size, font }));
    if (links.length && d.linkPlacement === "inline") first.push(new TextRun({ text: "  |  ", color: "888888", size, font }), ...links);
    first.push(...right([sameLine && !datesBelow ? e.location : "", d.datePlacement === "right" ? dates : ""].filter(Boolean).join("  ·  ")));

    const paras: Paragraph[] = [
      line(first, { before: pt((index ? d.entrySpacing : 0) + (e.spaceBefore || 0)), pageBreakBefore: e.pageBreakBefore, first: true }),
    ];
    if (e.organization && !sameLine) paras.push(line([org(true), ...right(datesBelow ? "" : e.location || "")]));
    const below = [dates, e.location].filter(Boolean).join("  ·  ");
    if (datesBelow && below) paras.push(line([new TextRun({ text: below, color: "555555", size, font })]));
    if (links.length && d.linkPlacement === "below") paras.push(line(links));
    const indent = shift ? { left: shift } : undefined;
    if (e.summary) paras.push(new Paragraph({ indent, spacing: { after: 20, line: lineSpacing }, children: runs(e.summary, { italics: true }) }));
    for (const bullet of e.bullets.filter(Boolean)) {
      paras.push(
        new Paragraph({
          numbering: { reference: "bullets", level: 0 },
          indent: shift ? { left: shift + convertMillimetersToTwip(5), hanging: convertMillimetersToTwip(3.5) } : undefined,
          spacing: { before: pt(d.bulletSpacing), after: 0, line: lineSpacing },
          children: runs(bullet),
        })
      );
    }
    if (d.showTags && e.tags?.length) {
      paras.push(
        new Paragraph({
          indent,
          spacing: { after: 0, line: lineSpacing },
          children: [new TextRun({ text: "Tech: ", bold: true, size, font }), new TextRun({ text: e.tags.join(", "), size, font })],
        })
      );
    }
    return paras;
  };

  /** A company project listed under the job it was built at. */
  const jobProject = (p: ResumeEntry): Paragraph[] => {
    const left = shift + convertMillimetersToTwip(5);
    const spacing = { before: 0, after: 0, line: lineSpacing };
    const links = (p.links || [])
      .filter((l) => l.url)
      .flatMap((l, i) => [
        new TextRun({ text: i ? " · " : "  |  ", color: "888888", size, font }),
        hyperlink(l.url, d.linkStyle === "url" ? shortUrl(l.url) : l.label),
      ]);
    return [
      new Paragraph({
        keepNext: true,
        indent: { left },
        spacing: { ...spacing, before: pt(d.bulletSpacing + 3 + (p.spaceBefore || 0)) },
        children: [new TextRun({ text: p.title, bold: true, size, font }), ...links],
      }),
      ...(p.summary ? [new Paragraph({ indent: { left }, spacing, children: runs(p.summary, { italics: true }) })] : []),
      ...p.bullets.filter(Boolean).map(
        (bullet) =>
          new Paragraph({
            numbering: { reference: "bullets", level: 0 },
            indent: { left: left + convertMillimetersToTwip(5), hanging: convertMillimetersToTwip(3.5) },
            spacing: { ...spacing, before: pt(d.bulletSpacing) },
            children: runs(bullet),
          })
      ),
      ...(d.showTags && p.tags?.length
        ? [new Paragraph({ indent: { left }, spacing, children: [new TextRun({ text: "Tech: ", bold: true, size, font }), new TextRun({ text: p.tags.join(", "), size, font })] })]
        : []),
    ];
  };

  const sectionBody = (s: PrintSection): Paragraph[] => {
    const out: Paragraph[] = [];
    if (s.text) {
      for (const para of s.text.split(/\n{2,}/)) {
        out.push(new Paragraph({ spacing: { after: 60, line: lineSpacing }, children: runs(para) }));
      }
    }
    (s.entries || []).forEach((e: PrintEntry, i) => out.push(...entryHead(e, i), ...(e.projects || []).flatMap(jobProject)));
    if (s.skillGroups?.length) {
      if (d.skillsLayout === "inline" && s.skillGroups.length > 0) {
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
    const items = printableItems(s);
    if (items.length) {
      if (s.kind === "languages" || s.kind === "interests") {
        out.push(new Paragraph({ spacing: { after: 20, line: lineSpacing }, children: runs(items.join(" · ")) }));
      } else if (s.kind === "personal") {
        for (const item of items) {
          const colon = item.indexOf(":");
          out.push(
            new Paragraph({
              spacing: { after: 0, line: lineSpacing },
              tabStops: [{ type: TabStopType.LEFT, position: convertMillimetersToTwip(40) }],
              children:
                colon > 0
                  ? [new TextRun({ text: item.slice(0, colon), bold: true, size, font }), new TextRun({ text: `\t: ${item.slice(colon + 1).trim()}`, size, font })]
                  : runs(item),
            })
          );
        }
      } else if (s.kind === "references") {
        for (const item of items) out.push(new Paragraph({ spacing: { after: pt(d.entrySpacing + 3), line: lineSpacing }, children: runs(item) }));
      } else {
        for (const item of items) {
          out.push(new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: pt(d.bulletSpacing), line: lineSpacing }, children: runs(item) }));
        }
      }
    }
    if (s.kind === "declaration" && s.text) {
      out.push(
        new Paragraph({ spacing: { before: 640 }, children: [new TextRun({ text: "______________________________", size, font })] }),
        new Paragraph({ children: [new TextRun({ text: b.name, bold: true, size, font })] }),
        new Paragraph({ children: [new TextRun({ text: "Signature & date", color: "555555", size, font })] })
      );
    }
    return out;
  };

  for (const s of printableSections(doc)) {
    const body = sectionBody(s);
    if (body.length === 0) continue;
    children.push(heading(s), ...body);
  }

  const document = new Document({
    creator: b.name || "JobRadar",
    title: `${b.name} — ${doc.target.jobTitle}`,
    styles: {
      default: { document: { run: { font, size }, paragraph: { spacing: { line: lineSpacing } } } },
      characterStyles: [
        { id: "Hyperlink", name: "Hyperlink", basedOn: "DefaultParagraphFont", run: { color: linkColor } },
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
              text: d.bullet,
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: convertMillimetersToTwip(5), hanging: convertMillimetersToTwip(3.5) } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { size: paper, margin: { top: marginY, bottom: marginY, left: margin, right: margin } } },
        children,
      },
    ],
  });

  return Packer.toBuffer(document);
}
