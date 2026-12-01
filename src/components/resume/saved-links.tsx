"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CareerProfile, ResumeEntry } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/overlay";
import { ENTRY_PRESETS, HEADER_PRESETS, LinksEditor, TestLink } from "./link-editor";
import { normalizeUrl } from "@/lib/resume/text";

const GROUPS = [
  { key: "experience", title: "Companies" },
  { key: "workprojects", title: "Professional projects" },
  { key: "projects", title: "Personal projects" },
  { key: "education", title: "Education" },
  { key: "certifications", title: "Certifications" },
  { key: "publications", title: "Publications" },
] as const;

type GroupKey = (typeof GROUPS)[number]["key"];

function Body({ career, onClose }: { career: CareerProfile; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => structuredClone(career));

  const setEntry = (key: GroupKey, id: string, patch: Partial<ResumeEntry>) =>
    setDraft((d) => ({ ...d, [key]: d[key].map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/resume/career", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          basics: draft.basics,
          experience: draft.experience,
          workprojects: draft.workprojects,
          projects: draft.projects,
          education: draft.education,
          certifications: draft.certifications,
          publications: draft.publications,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Save failed");
      return body as { documentsUpdated: number };
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: ["resume-career"] });
      queryClient.invalidateQueries({ queryKey: ["resume-docs"] });
      toast.success(r.documentsUpdated ? `Links saved and updated in ${r.documentsUpdated} resume${r.documentsUpdated === 1 ? "" : "s"}` : "Links saved");
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-6 px-5 py-4">
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-fg">Profile links (top of every resume)</h3>
          <p className="text-xs text-fg-muted">LinkedIn, GitHub and your portfolio. Put project links on the projects below.</p>
          <LinksEditor links={draft.basics.links} presets={HEADER_PRESETS} onChange={(links) => setDraft((d) => ({ ...d, basics: { ...d.basics, links } }))} />
        </section>
        {GROUPS.filter((g) => draft[g.key].length).map((g) => (
          <section key={g.key} className="space-y-3">
            <h3 className="text-sm font-semibold text-fg">{g.title}</h3>
            {draft[g.key].map((e) => (
              <div key={e.id} className="space-y-2 rounded-lg border border-line bg-surface-2/50 p-3">
                <p className="text-sm font-medium text-fg">
                  {e.title}
                  {e.organization && <span className="font-normal text-fg-muted"> · {e.organization}</span>}
                </p>
                {(g.key === "experience" || g.key === "education") && (
                  <Field label="Website (makes the name clickable)">
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={e.orgUrl || ""}
                        onChange={(ev) => setEntry(g.key, e.id, { orgUrl: ev.target.value.trim() })}
                        onBlur={(ev) => setEntry(g.key, e.id, { orgUrl: normalizeUrl(ev.target.value) })}
                        placeholder="https://company.com"
                        aria-label={`Website of ${e.organization || e.title}`}
                      />
                      <TestLink url={e.orgUrl || ""} />
                    </div>
                  </Field>
                )}
                <LinksEditor links={e.links || []} presets={ENTRY_PRESETS} onChange={(links) => setEntry(g.key, e.id, { links })} />
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-line bg-surface px-5 py-3">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => save.mutate()} loading={save.isPending}>
          Save links
        </Button>
      </div>
    </div>
  );
}

/** One place for every address. Saving updates all resumes. */
export function SavedLinksSheet({ open, onClose, career }: { open: boolean; onClose: () => void; career: CareerProfile }) {
  return (
    <Sheet open={open} onClose={onClose} title="My links" description="Type each address once. Every resume and CV uses these." widthClass="max-w-2xl">
      <Body career={career} onClose={onClose} />
    </Sheet>
  );
}
