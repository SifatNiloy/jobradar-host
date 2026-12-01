import { CSSProperties, Fragment, ReactNode, forwardRef } from "react";
import { ResumeDesign, ResumeDocument, ResumeEntry, SkillGroup } from "@/types/resume";
import { FONTS, TemplateStyle, getTemplate } from "@/lib/resume/templates";
import { ORG_SEPARATORS, luminance, resolvedLinkColor, tint } from "@/lib/resume/design";
import { dateRange, linkText, parseInline, printableItems, shortUrl } from "@/lib/resume/text";
import { PrintEntry, PrintSection, headerContent, printableSections } from "@/lib/resume/layout";

/**
 * Renders a resume as ATS-friendly semantic HTML: h1/h2 headings, real lists, real text and real
 * <a> links. Used for the live preview, template thumbnails and the print/PDF page, so the PDF is
 * what the preview shows. Styles are inline so they are independent of the app theme.
 *
 * Elements marked `data-block` are the units that stay together on a page; the preview uses them
 * to show where the printed page breaks fall.
 */

export const MM_TO_PX = 96 / 25.4;
export const PAPER_MM = { a4: { w: 210, h: 297 }, letter: { w: 215.9, h: 279.4 } } as const;

const TEXT = "#1a1a1a";
const SOFT = "#374151";
const MUTED = "#4b5563";
const GUTTER_MM = 36;
const DATE_COLUMN_MM = 27;

/** Keeps colored blocks when printing, even with "Background graphics" turned off. */
const EXACT = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" } as CSSProperties;

interface Ctx {
  d: ResumeDesign;
  tpl: TemplateStyle;
  /** Link color, or null for "same as the surrounding text". */
  linkColor: string | null;
  /** Render links as plain text (thumbnails sit inside buttons). */
  inert: boolean;
}

/** A link: never underlined; colored unless the design keeps links the color of the text. */
function A({ ctx, href, plain, children }: { ctx: Ctx; href: string; plain?: boolean; children: ReactNode }) {
  const style: CSSProperties = { color: plain || !ctx.linkColor ? "inherit" : ctx.linkColor, textDecoration: "none" };
  if (ctx.inert || !href) return <span style={style}>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noreferrer" style={style}>
      {children}
    </a>
  );
}

/** Text with **bold**, [label](url) links and line breaks. */
function Inline({ text, ctx }: { text: string; ctx: Ctx }) {
  return (
    <>
      {parseInline(text).map((t, i) =>
        t.type === "link" ? (
          <A key={i} ctx={ctx} href={t.url}>
            {t.text}
          </A>
        ) : t.type === "bold" ? (
          <strong key={i}>{t.text}</strong>
        ) : (
          <Fragment key={i}>
            {t.text.split("\n").map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </Fragment>
        )
      )}
    </>
  );
}

function SectionTitle({ title, ctx }: { title: string; ctx: Ctx }) {
  const { d } = ctx;
  const accent = d.accentColor;
  const base: CSSProperties = {
    fontSize: `${d.fontSize * d.headingScale}pt`,
    fontWeight: 700,
    margin: 0,
    lineHeight: 1.2,
    breakAfter: "avoid",
    pageBreakAfter: "avoid",
  };
  const upper: CSSProperties = { textTransform: "uppercase", letterSpacing: "0.08em" };

  switch (d.headingStyle) {
    case "side":
      // Zero height lets the content start beside the title. A float would put every title ahead of
      // the content in the PDF's reading order, which confuses ATS parsers.
      return <h2 style={{ ...base, ...upper, letterSpacing: "0.06em", height: 0, width: `${GUTTER_MM}mm`, color: accent }}>{title}</h2>;
    case "centered":
      return (
        <h2 style={{ ...base, ...upper, display: "flex", alignItems: "center", gap: "8px", color: TEXT }}>
          <span aria-hidden style={{ flex: 1, borderTop: "0.75px solid #9ca3af" }} />
          {title}
          <span aria-hidden style={{ flex: 1, borderTop: "0.75px solid #9ca3af" }} />
        </h2>
      );
    case "filled":
      return <h2 style={{ ...base, ...upper, ...EXACT, color: TEXT, background: tint(accent, 0.13), padding: "2px 6px", borderRadius: "2px" }}>{title}</h2>;
    case "plain":
      return <h2 style={{ ...base, ...upper, letterSpacing: "0.12em", color: accent }}>{title}</h2>;
    case "rule":
      return <h2 style={{ ...base, ...upper, color: TEXT, borderBottom: `1px solid ${TEXT}`, paddingBottom: "2px" }}>{title}</h2>;
    case "accent-rule":
      return <h2 style={{ ...base, color: accent, borderBottom: `1.5px solid ${accent}`, paddingBottom: "2px" }}>{title}</h2>;
    case "bar":
      return <h2 style={{ ...base, ...upper, letterSpacing: "0.06em", color: TEXT, borderLeft: `3px solid ${accent}`, paddingLeft: "6px" }}>{title}</h2>;
    case "caps":
      return <h2 style={{ ...base, ...upper, letterSpacing: "0.1em", color: TEXT, borderBottom: "0.75px solid #9ca3af", paddingBottom: "1px" }}>{title}</h2>;
    case "underline":
    default:
      return <h2 style={{ ...base, color: accent, borderBottom: "1px solid #d1d5db", paddingBottom: "2px" }}>{title}</h2>;
  }
}

type BlockProps = { "data-block": "item"; "data-first"?: boolean; "data-break"?: string };

/** A company project listed under the job it was built at. */
function JobProject({ project, ctx }: { project: ResumeEntry; ctx: Ctx }) {
  const { d } = ctx;
  const links = (project.links || []).filter((l) => l.url);
  const bullets = project.bullets.filter((b) => b.trim());
  return (
    <div
      data-block="item"
      style={{
        breakInside: "avoid",
        pageBreakInside: "avoid",
        marginTop: `${d.bulletSpacing + 3 + (project.spaceBefore || 0)}pt`,
        marginLeft: d.datePlacement === "left" ? `${DATE_COLUMN_MM + 4}mm` : 0,
        paddingLeft: "1.15em",
      }}
    >
      <div>
        <strong style={{ fontWeight: 700 }}>{project.title}</strong>
        {links.length > 0 && (
          <span style={{ fontSize: "0.92em" }}>
            <span style={{ color: "#9ca3af", margin: "0 5px" }}>|</span>
            {links.map((l, i) => (
              <Fragment key={l.id}>
                {i > 0 && <span style={{ color: "#9ca3af" }}> · </span>}
                <A ctx={ctx} href={l.url}>
                  {d.linkStyle === "url" ? shortUrl(l.url) : l.label}
                </A>
              </Fragment>
            ))}
          </span>
        )}
      </div>
      {project.summary && (
        <div style={{ color: SOFT, fontStyle: "italic" }}>
          <Inline text={project.summary} ctx={ctx} />
        </div>
      )}
      {bullets.length > 0 && (
        <ul style={{ margin: `${d.bulletSpacing + 0.5}pt 0 0`, paddingLeft: "1.15em", listStyleType: `"${d.bullet}  "` }}>
          {bullets.map((b, i) => (
            <li key={i} style={{ marginTop: i === 0 ? 0 : `${d.bulletSpacing}pt`, paddingLeft: "0.1em" }}>
              <Inline text={b} ctx={ctx} />
            </li>
          ))}
        </ul>
      )}
      {d.showTags && project.tags && project.tags.length > 0 && (
        <div style={{ marginTop: "1.5pt", color: SOFT }}>
          <strong>Tech:</strong> {project.tags.join(", ")}
        </div>
      )}
    </div>
  );
}

function Entry({ entry, ctx, block, marginTop }: { entry: PrintEntry; ctx: Ctx; block: BlockProps; marginTop: number }) {
  const { d } = ctx;
  const sameLine = (entry.orgPlacement || d.orgPlacement) === "same-line";
  const dates = dateRange(entry, d.dateFormat);
  const datesBelow = d.datePlacement === "below";
  const datesLeft = d.datePlacement === "left";
  const links = (entry.links || []).filter((l) => l.url);
  const bullets = entry.bullets.filter((b) => b.trim());

  const organization = entry.organization ? (
    entry.orgUrl ? (
      <A ctx={ctx} href={entry.orgUrl}>
        {entry.organization}
      </A>
    ) : (
      entry.organization
    )
  ) : null;

  const linkList = links.map((l, i) => (
    <Fragment key={l.id}>
      {i > 0 && <span style={{ color: "#9ca3af" }}> · </span>}
      <A ctx={ctx} href={l.url}>
        {d.linkStyle === "url" ? shortUrl(l.url) : l.label}
      </A>
    </Fragment>
  ));

  const titleRight = [sameLine && !datesBelow ? entry.location : "", d.datePlacement === "right" ? dates : ""].filter(Boolean).join("  ·  ");
  const orgRight = !sameLine && !datesBelow ? entry.location : "";
  const belowLine = datesBelow ? [dates, entry.location].filter(Boolean).join("  ·  ") : "";
  const right: CSSProperties = { whiteSpace: "nowrap", color: MUTED, fontSize: "0.95em" };
  const row: CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" };

  const body = (
    <>
      <div style={row}>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontWeight: 700 }}>{entry.title}</strong>
          {organization && sameLine && (
            <span>
              {ORG_SEPARATORS[d.orgSeparator]}
              {organization}
            </span>
          )}
          {d.datePlacement === "inline" && dates && <span style={{ color: MUTED }}> ({dates})</span>}
          {links.length > 0 && d.linkPlacement === "inline" && (
            <span style={{ fontSize: "0.92em" }}>
              <span style={{ color: "#9ca3af", margin: "0 5px" }}>|</span>
              {linkList}
            </span>
          )}
        </div>
        {titleRight && <div style={right}>{titleRight}</div>}
      </div>
      {organization && !sameLine && (
        <div style={row}>
          <em style={{ color: SOFT, minWidth: 0 }}>{organization}</em>
          {orgRight && <span style={right}>{orgRight}</span>}
        </div>
      )}
      {belowLine && <div style={{ color: MUTED, fontSize: "0.95em" }}>{belowLine}</div>}
      {links.length > 0 && d.linkPlacement === "below" && <div style={{ fontSize: "0.92em" }}>{linkList}</div>}
      {entry.summary && (
        <div style={{ color: SOFT, fontStyle: "italic" }}>
          <Inline text={entry.summary} ctx={ctx} />
        </div>
      )}
      {bullets.length > 0 && (
        <ul style={{ margin: `${d.bulletSpacing + 0.5}pt 0 0`, paddingLeft: "1.15em", listStyleType: `"${d.bullet}  "` }}>
          {bullets.map((b, i) => (
            <li key={i} style={{ marginTop: i === 0 ? 0 : `${d.bulletSpacing}pt`, paddingLeft: "0.1em" }}>
              <Inline text={b} ctx={ctx} />
            </li>
          ))}
        </ul>
      )}
      {d.showTags && entry.tags && entry.tags.length > 0 && (
        <div style={{ marginTop: "1.5pt", color: SOFT }}>
          <strong>Tech:</strong> {entry.tags.join(", ")}
        </div>
      )}
    </>
  );

  const main = (
    <div
      {...block}
      data-break={entry.pageBreakBefore ? "1" : undefined}
      style={{
        breakInside: "avoid",
        pageBreakInside: "avoid",
        marginTop: `${marginTop + (entry.spaceBefore || 0)}pt`,
        ...(entry.pageBreakBefore ? { breakBefore: "page", pageBreakBefore: "always" } : {}),
      }}
    >
      {datesLeft ? (
        <div style={{ display: "flex", gap: "4mm" }}>
          <div style={{ width: `${DATE_COLUMN_MM}mm`, flexShrink: 0, color: MUTED, fontSize: "0.92em", paddingTop: "0.1em" }}>{dates}</div>
          <div style={{ flex: 1, minWidth: 0 }}>{body}</div>
        </div>
      ) : (
        body
      )}
    </div>
  );
  // Each project is its own block, so a job with several can continue onto the next page.
  return (
    <>
      {main}
      {entry.projects?.map((p) => <JobProject key={p.id} project={p} ctx={ctx} />)}
    </>
  );
}

/**
 * Called as a function, not rendered as `<Skills />`: `block` and `gap` advance SectionBody's counter,
 * so they must run during SectionBody's own render. A child component would run them again on a
 * second render (dev mode), giving server and browser different spacing (a hydration error).
 */
function renderSkills(groups: SkillGroup[], ctx: Ctx, block: () => BlockProps, gap: (between: number) => number) {
  const { d } = ctx;
  const filled = groups.filter((g) => g.skills.length);

  if (d.skillsLayout === "columns") {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "6mm", marginTop: `${gap(0)}pt` }}>
        {filled.map((g, i) => (
          <div key={g.id} {...block()} style={{ marginTop: i > 1 ? `${d.bulletSpacing + 2}pt` : 0, breakInside: "avoid" }}>
            {g.name && <div style={{ fontWeight: 700 }}>{g.name}</div>}
            <div>{g.skills.join(", ")}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {filled.map((g) => {
        const marginTop = gap(d.skillsLayout === "tags" ? d.bulletSpacing + 2 : d.bulletSpacing);
        return (
          <div key={g.id} {...block()} style={{ marginTop: `${marginTop}pt` }}>
            {g.name && <strong>{g.name}: </strong>}
            {d.skillsLayout === "tags"
              ? g.skills.map((s, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span
                      style={{
                        display: "inline-block",
                        border: `0.75px solid ${tint(d.accentColor, 0.45)}`,
                        borderRadius: "3px",
                        padding: "0 4px",
                        margin: "1.5px 0",
                        lineHeight: 1.35,
                      }}
                    >
                      {s}
                    </span>
                  </Fragment>
                ))
              : g.skills.join(d.skillsLayout === "inline" ? " · " : ", ")}
          </div>
        );
      })}
    </>
  );
}

function SectionBody({ section, ctx, name }: { section: PrintSection; ctx: Ctx; name: string }) {
  const { d } = ctx;
  const top = d.headingStyle === "side" ? 0 : d.headingSpacing;
  let count = 0;
  const block = (): BlockProps => ({ "data-block": "item", "data-first": count++ === 0 ? true : undefined });
  const gap = (between: number) => (count === 0 ? top : between);

  const parts: ReactNode[] = [];

  if (section.text) {
    section.text.split(/\n{2,}/).forEach((para, i) => {
      const marginTop = gap(4);
      parts.push(
        <p key={`p${i}`} {...block()} style={{ margin: `${marginTop}pt 0 0` }}>
          <Inline text={para} ctx={ctx} />
        </p>
      );
    });
  }

  for (const entry of section.entries || []) {
    const marginTop = gap(d.entrySpacing);
    parts.push(<Entry key={entry.id} entry={entry} ctx={ctx} block={block()} marginTop={marginTop} />);
  }

  if (section.skillGroups?.length) parts.push(<Fragment key="skills">{renderSkills(section.skillGroups, ctx, block, gap)}</Fragment>);

  const items = printableItems(section);
  if (items.length) {
    if (section.kind === "languages" || section.kind === "interests") {
      const marginTop = gap(3);
      parts.push(
        <p key="inline" {...block()} style={{ margin: `${marginTop}pt 0 0` }}>
          {items.map((item, i) => (
            <Fragment key={i}>
              {i > 0 && " · "}
              <Inline text={item} ctx={ctx} />
            </Fragment>
          ))}
        </p>
      );
    } else if (section.kind === "personal") {
      items.forEach((item, i) => {
        const marginTop = gap(d.bulletSpacing);
        const colon = item.indexOf(":");
        parts.push(
          <div key={i} {...block()} style={{ display: "flex", marginTop: `${marginTop}pt` }}>
            {colon > 0 ? (
              <>
                <span style={{ width: "40mm", flexShrink: 0, fontWeight: 700 }}>{item.slice(0, colon)}</span>
                <span style={{ minWidth: 0 }}>: {item.slice(colon + 1).trim()}</span>
              </>
            ) : (
              <span>{item}</span>
            )}
          </div>
        );
      });
    } else if (section.kind === "references") {
      parts.push(
        <div key="refs" style={{ display: "flex", flexWrap: "wrap", columnGap: "6mm", marginTop: `${top}pt` }}>
          {items.map((item, i) => (
            <div
              key={i}
              {...block()}
              style={{ width: items.length > 1 ? "calc(50% - 3mm)" : "100%", marginTop: i > (items.length > 1 ? 1 : 0) ? `${d.entrySpacing + 3}pt` : 0, breakInside: "avoid" }}
            >
              <Inline text={item} ctx={ctx} />
            </div>
          ))}
        </div>
      );
    } else {
      const columns = section.kind === "competencies";
      parts.push(
        <ul
          key="list"
          style={{
            margin: `${top}pt 0 0`,
            paddingLeft: "1.15em",
            listStyleType: `"${d.bullet}  "`,
            ...(columns ? { display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "2em" } : {}),
          }}
        >
          {items.map((item, i) => (
            <li key={i} {...block()} style={{ marginTop: i === 0 || (columns && i === 1) ? 0 : `${d.bulletSpacing}pt` }}>
              <Inline text={item} ctx={ctx} />
            </li>
          ))}
        </ul>
      );
    }
  }

  if (section.kind === "declaration" && section.text) {
    parts.push(
      <div key="sign" {...block()} style={{ marginTop: "34pt", breakInside: "avoid" }}>
        <div style={{ borderTop: `1px solid ${TEXT}`, width: "60mm", paddingTop: "2pt" }}>
          <strong>{name}</strong>
          <div style={{ color: MUTED }}>Signature &amp; date</div>
        </div>
      </div>
    );
  }

  return <>{parts}</>;
}


function Header({ doc, ctx }: { doc: ResumeDocument; ctx: Ctx }) {
  const { d, tpl } = ctx;
  const b = { ...doc.basics, ...headerContent(doc.basics, d) };
  const style = d.headerStyle;
  const solid = style === "solid";
  const split = style === "split";
  const center = d.headerAlign === "center" && !split;
  const photo = d.showPhoto && b.photo ? b.photo : null;

  // On a solid header, text is white unless the chosen color is too light to carry it.
  const onSolid = solid ? (luminance(d.accentColor) > 0.45 ? TEXT : "#ffffff") : null;
  const headerCtx: Ctx = solid ? { ...ctx, linkColor: null } : ctx;
  const sepColor = onSolid ? "rgba(255,255,255,0.55)" : "#9ca3af";

  const contact: ReactNode[] = [];
  if (b.email) contact.push(<A key="email" ctx={headerCtx} plain href={`mailto:${b.email}`}>{b.email}</A>);
  if (b.phone) contact.push(<A key="phone" ctx={headerCtx} plain href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>{b.phone}</A>);
  if (b.location) contact.push(<span key="loc">{b.location}</span>);
  const profileLinks: ReactNode[] = b.links.map((l) => (
    <A key={l.id} ctx={headerCtx} href={l.url}>
      {linkText(l, d.linkStyle)}
    </A>
  ));
  // One row by default; links can take a second row of their own.
  const rows = (d.linksOwnLine ? [contact, profileLinks] : [[...contact, ...profileLinks]]).filter((r) => r.length);

  const nameColor = onSolid || (tpl.nameAccent ? d.accentColor : TEXT);
  const muted = onSolid ? (onSolid === TEXT ? SOFT : "rgba(255,255,255,0.88)") : MUTED;
  const headline = onSolid || (tpl.headlineStyle === "accent" ? d.accentColor : MUTED);

  const nameBlock = (
    <>
      <h1
        style={{
          margin: 0,
          fontSize: `${d.fontSize * d.nameScale}pt`,
          fontWeight: 700,
          lineHeight: 1.1,
          letterSpacing: tpl.nameCase === "upper" ? "0.04em" : "-0.01em",
          textTransform: tpl.nameCase === "upper" ? "uppercase" : "none",
          color: nameColor,
        }}
      >
        {b.name || "Your Name"}
      </h1>
      {b.headline && <p style={{ margin: "3pt 0 0", fontSize: `${d.fontSize * 1.1}pt`, color: headline }}>{b.headline}</p>}
    </>
  );

  const contactBlock =
    rows.length === 0 ? null : split ? (
      <div style={{ color: muted, fontSize: `${d.fontSize * 0.95}pt`, textAlign: "right", lineHeight: 1.45, flexShrink: 0 }}>
        {rows.flat().map((part, i) => (
          <div key={i} style={{ whiteSpace: "nowrap" }}>
            {part}
          </div>
        ))}
      </div>
    ) : (
      rows.map((row, r) => (
        <p key={r} style={{ margin: `${r ? 1.5 : 4}pt 0 0`, color: muted, fontSize: `${d.fontSize * 0.95}pt`, display: "flex", flexWrap: "wrap", gap: "2px 0", justifyContent: center ? "center" : "flex-start" }}>
          {row.map((part, i) => (
            <span key={i} style={{ whiteSpace: "nowrap" }}>
              {part}
              {i < row.length - 1 && <span style={{ margin: "0 6px", color: sepColor }}>{d.contactSeparator}</span>}
            </span>
          ))}
        </p>
      ))
    );

  const box: CSSProperties =
    style === "band"
      ? { ...EXACT, background: tint(d.accentColor, 0.09), borderRadius: "6px", padding: "5mm 6mm" }
      : solid
        ? { ...EXACT, background: d.accentColor, borderRadius: "4px", padding: "5mm 6mm" }
        : style === "rule"
          ? { borderBottom: `3px double ${d.accentColor}`, paddingBottom: "3.5mm" }
          : {};

  return (
    <header
      style={{
        display: "flex",
        flexDirection: d.photoSide === "left" ? "row-reverse" : "row",
        alignItems: "center",
        gap: "6mm",
        textAlign: center ? "center" : "left",
        ...box,
      }}
    >
      {split ? (
        <div style={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "6mm" }}>
          <div style={{ minWidth: 0 }}>{nameBlock}</div>
          {contactBlock}
        </div>
      ) : (
        <div style={{ flex: 1, minWidth: 0 }}>
          {nameBlock}
          {contactBlock}
        </div>
      )}
      {photo && (
        <img
          src={photo}
          alt={b.name}
          style={{
            width: `${d.photoSize}mm`,
            height: `${d.photoShape === "circle" ? d.photoSize : d.photoSize * 1.25}mm`,
            objectFit: "cover",
            objectPosition: "center top",
            borderRadius: d.photoShape === "circle" ? "50%" : d.photoShape === "rounded" ? "8px" : 0,
            flexShrink: 0,
            ...(solid ? { border: "2px solid rgba(255,255,255,0.85)" } : {}),
          }}
        />
      )}
    </header>
  );
}

export interface ResumePaperProps {
  doc: ResumeDocument;
  /** "screen" adds page padding and width; "print" leaves margins to @page. */
  mode?: "screen" | "print";
  /** Show links as plain styled text (for thumbnails). */
  inert?: boolean;
  className?: string;
}

export const ResumePaper = forwardRef<HTMLElement, ResumePaperProps>(function ResumePaper(
  { doc, mode = "screen", inert = false, className },
  ref
) {
  const d = doc.design;
  const ctx: Ctx = { d, tpl: getTemplate(d.template), inert, linkColor: resolvedLinkColor(d) };
  const paper = PAPER_MM[d.paper];
  const side = d.headingStyle === "side";

  const style: CSSProperties = {
    ...EXACT,
    fontFamily: FONTS[d.fontFamily]?.css || FONTS.calibri.css,
    fontSize: `${d.fontSize}pt`,
    lineHeight: d.lineHeight,
    color: TEXT,
    background: "#ffffff",
    boxSizing: "border-box",
    ...(mode === "screen" ? { width: `${paper.w}mm`, minHeight: `${paper.h}mm`, padding: `${d.marginY}mm ${d.margin}mm` } : { width: "100%" }),
  };

  return (
    <article ref={ref} className={`resume-paper ${className || ""}`} style={style}>
      <Header doc={doc} ctx={ctx} />
      {printableSections(doc).map((s) => (
          <section
            key={s.id}
            data-block="section"
            data-break={s.pageBreakBefore ? "1" : undefined}
            style={{
              marginTop: `${d.sectionSpacing + (s.spaceBefore || 0)}pt`,
              ...(s.pageBreakBefore ? { breakBefore: "page", pageBreakBefore: "always" } : {}),
            }}
          >
            <div style={side ? { borderTop: "0.75px solid #d1d5db", paddingTop: "5pt", display: "flow-root" } : undefined}>
              <SectionTitle title={s.title} ctx={ctx} />
              <div style={side ? { marginLeft: `${GUTTER_MM + 4}mm`, minHeight: "2.6em" } : undefined}>
                <SectionBody section={s} ctx={ctx} name={doc.basics.name} />
              </div>
            </div>
          </section>
        ))}
    </article>
  );
});
