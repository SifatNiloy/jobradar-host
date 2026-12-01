"use client";

import { Minimize2, RotateCcw } from "lucide-react";
import { ContactField, ResumeDesign, ResumeDocument, TemplateId } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Field, Segmented, Select, Switch } from "@/components/ui/primitives";
import { DateFormatSelect } from "./editors";
import { TemplateThumb } from "./template-thumb";
import {
  ACCENT_COLORS,
  BULLETS,
  FONTS,
  HEADER_STYLES,
  HEADING_STYLES,
  SKILLS_LAYOUTS,
  designForTemplate,
  getTemplate,
  templatesFor,
} from "@/lib/resume/templates";
import { cn } from "@/lib/utils";

type NumberKey = {
  [K in keyof ResumeDesign]: ResumeDesign[K] extends number ? K : never;
}[keyof ResumeDesign];

type Slider = [NumberKey, string, number, number, number, string];

const TEXT_SLIDERS: Slider[] = [
  ["fontSize", "Font size", 8.5, 12.5, 0.25, "pt"],
  ["nameScale", "Name size", 1.4, 3.2, 0.1, "×"],
  ["headingScale", "Section heading size", 0.9, 1.6, 0.02, "×"],
];

const SPACE_SLIDERS: Slider[] = [
  ["lineHeight", "Line spacing", 1.05, 1.7, 0.01, "×"],
  ["sectionSpacing", "Between sections", 3, 30, 1, "pt"],
  ["headingSpacing", "Below section headings", 0, 20, 0.5, "pt"],
  ["entrySpacing", "Between entries", 0, 24, 0.5, "pt"],
  ["bulletSpacing", "Between bullets", 0, 8, 0.5, "pt"],
  ["margin", "Side margins", 8, 28, 1, "mm"],
  ["marginY", "Top and bottom margins", 6, 28, 1, "mm"],
];

const CONTACT_FIELDS: [ContactField, string][] = [
  ["headline", "Headline"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["location", "Location"],
];

function Group({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-xl border border-line bg-surface">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-fg marker:hidden">
        <span className="mr-2 inline-block text-fg-subtle transition-transform group-open:rotate-90">›</span>
        {title}
      </summary>
      <div className="space-y-4 border-t border-line p-3">{children}</div>
    </details>
  );
}

export function DesignPanel({
  doc,
  pages,
  fitting,
  onFit,
  onDesign,
}: {
  doc: ResumeDocument;
  pages: number;
  fitting: boolean;
  onFit: () => void;
  /** Apply a design change; rapid changes with the same key become one undo step. */
  onDesign: (patch: Partial<ResumeDesign>, key?: string) => void;
}) {
  const d = doc.design;

  const slider = ([key, label, min, max, step, unit]: Slider) => (
    <div key={key} className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-fg-muted">{label}</span>
        <span className="tabular-nums text-fg">
          {Math.round(d[key] * 100) / 100}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={d[key]}
        onChange={(e) => onDesign({ [key]: Number(e.target.value) }, `design-${key}`)}
        className="w-full accent-[var(--jr-accent)]"
        aria-label={label}
      />
    </div>
  );

  const applyTemplate = (id: TemplateId) => onDesign(designForTemplate(id, d));

  return (
    <div className="space-y-3">
      <Group title="Template" open>
        <div className="grid grid-cols-3 gap-2">
          {templatesFor(doc.format).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t.id)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border p-2 transition-colors",
                d.template === t.id ? "border-accent bg-accent/8" : "border-line hover:border-line-strong"
              )}
              title={t.description}
            >
              <TemplateThumb templateId={t.id} format={doc.format} doc={doc} scale={0.17} />
              <span className="text-xs font-medium text-fg">{t.name}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-fg-muted">
          <span className="font-medium text-fg">{getTemplate(d.template).name}:</span> {getTemplate(d.template).description} Best for{" "}
          {getTemplate(d.template).bestFor.toLowerCase()}.
        </p>
      </Group>

      <Group title="Style: mix and match" open>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Header">
            <Select value={d.headerStyle} onChange={(e) => onDesign({ headerStyle: e.target.value as ResumeDesign["headerStyle"] })} aria-label="Header style">
              {HEADER_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Section headings">
            <Select value={d.headingStyle} onChange={(e) => onDesign({ headingStyle: e.target.value as ResumeDesign["headingStyle"] })} aria-label="Section heading style">
              {HEADING_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Skills">
            <Select value={d.skillsLayout} onChange={(e) => onDesign({ skillsLayout: e.target.value as ResumeDesign["skillsLayout"] })} aria-label="Skills layout">
              {SKILLS_LAYOUTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Bullet">
            <div className="flex gap-1" role="radiogroup" aria-label="Bullet style">
              {BULLETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={d.bullet === b}
                  onClick={() => onDesign({ bullet: b })}
                  className={cn(
                    "h-9 w-9 rounded-lg border text-base text-fg",
                    d.bullet === b ? "border-accent bg-accent/10" : "border-line hover:border-line-strong"
                  )}
                >
                  {b}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <Switch checked={d.showTags} onChange={(showTags) => onDesign({ showTags })} label={<span className="text-sm">Show “Tech: …” under roles and projects</span>} />
      </Group>

      <Group title="Layout: names, dates and links" open>
        <Field label="Company / university name">
          <Segmented
            value={d.orgPlacement}
            onChange={(orgPlacement) => onDesign({ orgPlacement })}
            options={[
              { id: "same-line", label: "Same line as title" },
              { id: "next-line", label: "Next line" },
            ]}
            size="sm"
          />
        </Field>
        {d.orgPlacement === "same-line" && (
          <Field label="Separator">
            <Segmented
              value={d.orgSeparator}
              onChange={(orgSeparator) => onDesign({ orgSeparator })}
              options={[
                { id: "dash", label: "Title — Name" },
                { id: "pipe", label: "|" },
                { id: "comma", label: "," },
                { id: "at", label: "at" },
              ]}
              size="sm"
            />
          </Field>
        )}
        <Field label="Dates">
          <Segmented
            value={d.datePlacement}
            onChange={(datePlacement) => onDesign({ datePlacement })}
            options={[
              { id: "right", label: "Right side" },
              { id: "left", label: "Left column" },
              { id: "inline", label: "After title" },
              { id: "below", label: "Own line" },
            ]}
            size="sm"
          />
        </Field>
        <Field label="Project and company links">
          <Segmented
            value={d.linkPlacement}
            onChange={(linkPlacement) => onDesign({ linkPlacement })}
            options={[
              { id: "inline", label: "Beside the title" },
              { id: "below", label: "Own line" },
            ]}
            size="sm"
          />
        </Field>
        <Field
          label="Link text"
          hint={
            d.linkStyle === "label"
              ? "Clickable words like “LinkedIn” or “Live preview”."
              : "Shows short addresses like linkedin.com/in/you, readable even when printed."
          }
        >
          <Segmented
            value={d.linkStyle}
            onChange={(linkStyle) => onDesign({ linkStyle })}
            options={[
              { id: "label", label: "Clickable words" },
              { id: "url", label: "Short addresses" },
            ]}
            size="sm"
          />
        </Field>
        <Field
          label="Link color"
          hint={
            d.linkColor === "accent"
              ? "Recommended. Links are never underlined, so the color is what tells a recruiter they can click."
              : "Links look like normal text. Still clickable in the PDF, but nothing shows that they are."
          }
        >
          <Segmented
            value={d.linkColor}
            onChange={(linkColor) => onDesign({ linkColor })}
            options={[
              { id: "accent", label: "Colored" },
              { id: "text", label: "Same as text" },
            ]}
            size="sm"
          />
        </Field>
        <p className="text-[11px] text-fg-subtle">
          To change one entry only, open it in the Content tab and use “Layout of this entry”.
        </p>
      </Group>

      <Group title="Projects">
        <Field
          label="Company projects"
          hint={
            d.projectPlacement === "under-job"
              ? "Each project is listed under the job with the same company name. Unmatched ones keep their own section."
              : "Company and personal projects each have their own heading."
          }
        >
          <Segmented
            value={d.projectPlacement}
            onChange={(projectPlacement) => onDesign({ projectPlacement })}
            options={[
              { id: "section", label: "Own section" },
              { id: "under-job", label: "Under each job" },
            ]}
            size="sm"
          />
        </Field>
        {d.projectPlacement === "section" && (
          <Switch
            checked={d.showProjectCompany}
            onChange={(showProjectCompany) => onDesign({ showProjectCompany })}
            label={<span className="text-sm">Show the company name on company projects</span>}
          />
        )}
        <p className="text-[11px] text-fg-subtle">
          In the Content tab you can hide a project from this resume, or change it between company and personal.
        </p>
      </Group>

      <Group title="Header details">
        <div className="grid grid-cols-2 gap-2">
          {CONTACT_FIELDS.map(([field, label]) => (
            <Switch
              key={field}
              checked={!d.hiddenContact.includes(field)}
              onChange={(shown) =>
                onDesign({ hiddenContact: shown ? d.hiddenContact.filter((f) => f !== field) : [...d.hiddenContact, field] })
              }
              label={<span className="text-sm">{label}</span>}
            />
          ))}
        </div>
        <Field label="Separator between contact details">
          <Segmented
            value={d.contactSeparator}
            onChange={(contactSeparator) => onDesign({ contactSeparator })}
            options={[
              { id: "|", label: "Line |" },
              { id: "•", label: "Bullet •" },
              { id: "·", label: "Dot ·" },
            ]}
            size="sm"
          />
        </Field>
        <Switch
          checked={d.linksOwnLine}
          onChange={(linksOwnLine) => onDesign({ linksOwnLine })}
          label={<span className="text-sm">Put profile links on their own line</span>}
        />
        <p className="text-[11px] text-fg-subtle">To hide a single link, use the eye beside it in the Content tab.</p>
      </Group>

      <Group title="Spacing and margins">{SPACE_SLIDERS.map(slider)}</Group>

      <Group title="Font and color">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Font">
            <Select value={d.fontFamily} onChange={(e) => onDesign({ fontFamily: e.target.value as ResumeDesign["fontFamily"] })}>
              {Object.entries(FONTS).map(([id, f]) => (
                <option key={id} value={id}>
                  {f.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date format">
            <DateFormatSelect value={d.dateFormat} onChange={(v) => onDesign({ dateFormat: v as ResumeDesign["dateFormat"] })} />
          </Field>
        </div>
        {TEXT_SLIDERS.map(slider)}
        <Field label="Accent color">
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onDesign({ accentColor: c })}
                className={cn("h-7 w-7 rounded-full ring-offset-2 ring-offset-canvas", d.accentColor === c && "ring-2 ring-accent")}
                style={{ background: c }}
                aria-label={`Accent ${c}`}
              />
            ))}
            <input
              type="color"
              value={d.accentColor}
              onChange={(e) => onDesign({ accentColor: e.target.value }, "design-color")}
              className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent"
              aria-label="Custom accent color"
            />
          </div>
        </Field>
        <Field label="Header alignment">
          <Segmented value={d.headerAlign} onChange={(headerAlign) => onDesign({ headerAlign })} options={[{ id: "left", label: "Left" }, { id: "center", label: "Center" }]} size="sm" />
        </Field>
        <Field label="Paper size" hint="A4 for Bangladesh, Europe and Asia; Letter for the US and Canada.">
          <Segmented value={d.paper} onChange={(paper) => onDesign({ paper })} options={[{ id: "a4", label: "A4" }, { id: "letter", label: "US Letter" }]} size="sm" />
        </Field>
      </Group>

      <Group title="Photo" open={doc.format === "cv"}>
        <Switch checked={d.showPhoto} onChange={(showPhoto) => onDesign({ showPhoto })} label={<span className="text-sm">Show my photo</span>} />
        {!doc.basics.photo && <p className="text-xs text-warning">Upload a photo in the Content tab under “Header · contact, photo & links”.</p>}
        {d.showPhoto && (
          <>
            <Field label="Shape">
              <Segmented
                value={d.photoShape}
                onChange={(photoShape) => onDesign({ photoShape })}
                options={[
                  { id: "rounded", label: "Rounded" },
                  { id: "portrait", label: "Square corners" },
                  { id: "circle", label: "Circle" },
                ]}
                size="sm"
              />
            </Field>
            <Field label="Side">
              <Segmented value={d.photoSide} onChange={(photoSide) => onDesign({ photoSide })} options={[{ id: "left", label: "Left" }, { id: "right", label: "Right" }]} size="sm" />
            </Field>
            {slider(["photoSize", "Photo width", 20, 50, 1, "mm"])}
          </>
        )}
      </Group>

      <div className="flex flex-wrap gap-2 pt-1">
        <Button size="sm" onClick={onFit} disabled={pages <= 1} loading={fitting}>
          {!fitting && <Minimize2 className="h-4 w-4" />} Fit to one page
        </Button>
        <Button size="sm" variant="ghost" onClick={() => applyTemplate(d.template)}>
          <RotateCcw className="h-4 w-4" /> Reset to template defaults
        </Button>
      </div>
    </div>
  );
}
