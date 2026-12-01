"use client";

import { AlertTriangle, ExternalLink, Eye, EyeOff, FolderInput, Plus, Trash2 } from "lucide-react";
import { LinkKind, ResumeLink } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/primitives";
import { MenuItem, Popover } from "@/components/ui/overlay";
import { ProjectKind, looksLikeProjectLink } from "@/lib/resume/projects";
import { defaultLinkLabel, detectLinkKind, isCompleteUrl, newId, normalizeUrl } from "@/lib/resume/text";
import { cn } from "@/lib/utils";

export interface LinkPreset {
  kind: LinkKind;
  label: string;
}

export const HEADER_PRESETS: LinkPreset[] = [
  { kind: "linkedin", label: "LinkedIn" },
  { kind: "github", label: "GitHub" },
  { kind: "portfolio", label: "Portfolio" },
  { kind: "website", label: "Website" },
];

export const ENTRY_PRESETS: LinkPreset[] = [
  { kind: "live", label: "Live preview" },
  { kind: "github", label: "GitHub" },
  { kind: "website", label: "Website" },
  { kind: "other", label: "Certificate" },
];

/** Opens the address in a new tab so it can be checked before a recruiter clicks it. */
export function TestLink({ url }: { url: string }) {
  const ready = isCompleteUrl(url);
  return (
    <a
      href={ready ? normalizeUrl(url) : undefined}
      target="_blank"
      rel="noreferrer"
      aria-disabled={!ready}
      title={ready ? "Open this link to check it" : "Enter a full address first"}
      aria-label="Open link"
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-subtle",
        ready ? "hover:bg-surface-2 hover:text-accent" : "cursor-not-allowed opacity-30"
      )}
    >
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

export type MoveToProject = (link: ResumeLink, kind: ProjectKind, organization?: string) => void;

/** Offered under a header link that points at a project rather than at the person. */
function MoveNotice({ link, companies, onMove }: { link: ResumeLink; companies: string[]; onMove: MoveToProject }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1.5">
      <FolderInput className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
      <span className="mr-auto text-[11px] text-fg-muted">Is this a project? Move it out of the header:</span>
      <Popover
        align="end"
        className="w-64"
        trigger={({ toggle }) => (
          <Button size="xs" variant="soft" onClick={toggle}>
            Company project
          </Button>
        )}
      >
        {(close) => (
          <>
            <p className="px-2 py-1 text-[11px] text-fg-subtle">Which company was it built at?</p>
            {companies.map((c) => (
              <MenuItem
                key={c}
                onClick={() => {
                  close();
                  onMove(link, "workprojects", c);
                }}
              >
                {c}
              </MenuItem>
            ))}
            <MenuItem
              onClick={() => {
                close();
                onMove(link, "workprojects");
              }}
            >
              {companies.length ? "Another company (fill in later)" : "Add as a company project"}
            </MenuItem>
          </>
        )}
      </Popover>
      <Button size="xs" variant="secondary" onClick={() => onMove(link, "projects")}>
        Personal project
      </Button>
    </div>
  );
}

export function LinksEditor({
  links,
  onChange,
  presets,
  hideable,
  onMoveToProject,
  companies = [],
}: {
  links: ResumeLink[];
  onChange: (links: ResumeLink[]) => void;
  presets: LinkPreset[];
  /** Offer to keep a link but leave it off this resume. */
  hideable?: boolean;
  /** Set for header links: project addresses can be moved onto a project. */
  onMoveToProject?: MoveToProject;
  companies?: string[];
}) {
  const set = (i: number, patch: Partial<ResumeLink>) => onChange(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-2">
      {links.map((link, i) => (
        <div key={link.id} className="space-y-1">
          <div className={cn("flex items-center gap-1.5", link.hidden && "opacity-60")}>
            <Input
              value={link.label}
              onChange={(e) => set(i, { label: e.target.value })}
              placeholder="Link text"
              className="w-28 shrink-0"
              aria-label="Link text"
            />
            <Input
              value={link.url}
              onChange={(e) => set(i, { url: e.target.value.trim(), unverified: undefined })}
              onBlur={(e) => {
                const url = normalizeUrl(e.target.value);
                if (!url || url === link.url) return;
                set(i, { url, kind: link.kind === "other" ? detectLinkKind(url) : link.kind });
              }}
              placeholder="https://…"
              inputMode="url"
              aria-label={`${link.label || "Link"} address`}
              className={cn(link.unverified && "border-warning")}
            />
            <TestLink url={link.url} />
            {hideable && (
              <button
                type="button"
                onClick={() => set(i, { hidden: link.hidden ? undefined : true })}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-2 hover:text-fg"
                title={link.hidden ? "Hidden on this resume. Click to show it." : "Hide on this resume"}
                aria-label={link.hidden ? `Show ${link.label}` : `Hide ${link.label}`}
              >
                {link.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => onChange(links.filter((_, j) => j !== i))}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-subtle hover:bg-danger/10 hover:text-danger"
              aria-label="Remove link"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {onMoveToProject && isCompleteUrl(link.url) && looksLikeProjectLink(link) && (
            <MoveNotice link={link} companies={companies} onMove={onMoveToProject} />
          )}
          {link.unverified && (
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-warning">
              <AlertTriangle className="h-3 w-3" />
              This address was guessed by AI, not found in your files. Open it and fix it, or
              <button type="button" className="font-semibold underline" onClick={() => set(i, { unverified: undefined })}>
                confirm it is correct
              </button>
            </p>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => (
          <Button
            key={p.label}
            size="xs"
            variant="ghost"
            onClick={() => onChange([...links, { id: newId("lnk"), url: "", kind: p.kind, label: p.label || defaultLinkLabel(p.kind) }])}
          >
            <Plus className="h-3.5 w-3.5" /> {p.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
