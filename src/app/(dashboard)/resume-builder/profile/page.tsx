"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, FileUp, Loader2, Save, Sparkles, Trash2, UploadCloud, X } from "lucide-react";
import { CareerProfile } from "@/types/resume";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader, Switch, Textarea } from "@/components/ui/primitives";
import { AutoTextarea, BasicsEditor, EntryListEditor, SkillGroupsEditor, TagInput } from "@/components/resume/editors";
import { cn } from "@/lib/utils";

interface CareerResponse {
  career: CareerProfile | null;
  profileResumes: { id: string; label: string; fileName?: string; chars: number }[];
  aiAvailable: boolean;
}

const ABOUT_PROMPTS = [
  "Achievements with numbers (users, %, revenue, time saved)",
  "Work not on my resume (freelance, open source, family business, teaching)",
  "Leadership: people I led, mentored or coordinated",
  "Tools and domains I know but rarely list",
  "Roles I am considering and why",
  "Awards, competitions, publications, volunteering",
];

const SECTIONS = [
  { id: "basics", label: "Contact" },
  { id: "summary", label: "Summary" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "education", label: "Education" },
  { id: "skills", label: "Skills" },
  { id: "certifications", label: "Certifications" },
  { id: "awards", label: "Awards" },
  { id: "publications", label: "Publications" },
  { id: "volunteer", label: "Volunteering" },
  { id: "more", label: "Languages & more" },
  { id: "facts", label: "Remembered answers" },
] as const;

export default function CareerProfilePage() {
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [aboutMe, setAboutMe] = useState("");
  const [includeProfile, setIncludeProfile] = useState(true);
  const [rebuild, setRebuild] = useState(false);
  const [draft, setDraft] = useState<CareerProfile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [report, setReport] = useState<{ name: string; chars: number; error?: string }[] | null>(null);

  const { data, isLoading } = useQuery<CareerResponse>({
    queryKey: ["resume-career"],
    queryFn: async () => (await fetch("/api/resume/career")).json(),
  });

  useEffect(() => {
    if (data?.career && !dirty) {
      setDraft(data.career);
      setAboutMe((prev) => prev || data.career?.aboutMe || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const importMutation = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      files.forEach((f) => form.append("files", f));
      form.set("aboutMe", aboutMe);
      form.set("includeProfileResumes", includeProfile ? "1" : "0");
      form.set("rebuild", rebuild ? "1" : "0");
      const res = await fetch("/api/resume/career/import", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw Object.assign(new Error(body.error || "Import failed"), { files: body.files });
      return body as { career: CareerProfile; usedAI: boolean; files: { name: string; chars: number; error?: string }[] };
    },
    onSuccess: (r) => {
      setDraft(r.career);
      setDirty(false);
      setFiles([]);
      setReport(r.files);
      queryClient.setQueryData<CareerResponse>(["resume-career"], (old) => (old ? { ...old, career: r.career } : old));
      toast.success(r.usedAI ? "Career profile built with AI. Review it below." : "Profile built without AI (no Gemini key or AI unavailable). Review and fill in below.");
    },
    onError: (e: Error & { files?: { name: string; chars: number; error?: string }[] }) => {
      if (e.files) setReport(e.files);
      toast.error(e.message);
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (career: CareerProfile) => {
      const res = await fetch("/api/resume/career", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(career),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Save failed");
      return body.career as CareerProfile;
    },
    onSuccess: (career) => {
      setDraft(career);
      setDirty(false);
      queryClient.setQueryData<CareerResponse>(["resume-career"], (old) => (old ? { ...old, career } : old));
      toast.success("Career profile saved");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  const update = (patch: Partial<CareerProfile>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setDirty(true);
  };

  const addFiles = (list: FileList | File[]) => {
    const accepted = Array.from(list).filter((f) => /\.(pdf|docx|txt|md)$/i.test(f.name));
    if (accepted.length < Array.from(list).length) toast.error("Only PDF, DOCX, TXT and MD files are supported");
    setFiles((prev) => [...prev, ...accepted.filter((f) => !prev.some((p) => p.name === f.name))].slice(0, 6));
  };

  const career = draft;
  const canBuild = files.length > 0 || aboutMe.trim().length > 0 || (includeProfile && (data?.profileResumes.length || 0) > 0) || Boolean(career);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-28 sm:px-6 lg:py-8">
      <Link href="/resume-builder" className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Resume builder
      </Link>
      <PageHeader
        title="Career profile"
        description="Everything about your background in one place. Tailored resumes are written only from what is here, so nothing gets invented."
      />

      {/* Import */}
      <Card>
        <CardHeader
          icon={<Sparkles className="h-4 w-4" />}
          title={career ? "Add more information" : "Build your profile"}
          description="Upload old resumes or CVs (as many versions as you have) and tell the AI what they leave out."
        />
        <div className="space-y-4 px-5 pb-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInput.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInput.current?.click()}
            role="button"
            tabIndex={0}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
              dragging ? "border-accent bg-accent/8" : "border-line hover:border-line-strong hover:bg-surface-2/50"
            )}
          >
            <UploadCloud className="h-7 w-7 text-fg-subtle" />
            <p className="mt-2 text-sm font-medium text-fg">Drop resumes here or click to browse</p>
            <p className="mt-0.5 text-xs text-fg-muted">PDF, DOCX, TXT or MD · up to 6 files · 8 MB each</p>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((f) => (
                <li key={f.name} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-sm">
                  <FileUp className="h-4 w-4 text-fg-subtle" />
                  <span className="min-w-0 flex-1 truncate text-fg">{f.name}</span>
                  <span className="text-xs text-fg-subtle">{Math.round(f.size / 1024)} KB</span>
                  <button type="button" onClick={() => setFiles(files.filter((x) => x !== f))} className="text-fg-subtle hover:text-fg" aria-label={`Remove ${f.name}`}>
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {(data?.profileResumes.length || 0) > 0 && (
            <Switch
              checked={includeProfile}
              onChange={setIncludeProfile}
              label={
                <span className="text-sm text-fg">
                  Also use the {data!.profileResumes.length} resume{data!.profileResumes.length === 1 ? "" : "s"} on your Profile page
                  <span className="ml-1 text-fg-subtle">({data!.profileResumes.map((r) => r.label).join(", ")})</span>
                </span>
              }
            />
          )}

          <div className="space-y-2">
            <label htmlFor="about-me" className="text-xs font-medium text-fg-muted">
              More about me
            </label>
            <Textarea
              id="about-me"
              rows={6}
              value={aboutMe}
              onChange={(e) => setAboutMe(e.target.value)}
              placeholder="Write freely in English or Bangla-English. Anything your resumes miss: achievements, numbers, side work, leadership, tools, the kinds of roles you want next…"
            />
            <div className="flex flex-wrap gap-1.5">
              {ABOUT_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAboutMe((v) => `${v.trim()}${v.trim() ? "\n\n" : ""}${p}: `)}
                  className="rounded-full border border-line px-2.5 py-1 text-[11px] text-fg-muted hover:border-line-strong hover:text-fg"
                >
                  + {p}
                </button>
              ))}
            </div>
          </div>

          {career && (
            <Switch
              checked={rebuild}
              onChange={setRebuild}
              label={<span className="text-sm text-fg">Rebuild from scratch instead of merging into the current profile</span>}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={() => importMutation.mutate()} loading={importMutation.isPending} disabled={!canBuild}>
              {!importMutation.isPending && <Sparkles className="h-4 w-4" />}
              {importMutation.isPending ? "Reading documents and building…" : career ? "Merge into profile" : "Build my profile"}
            </Button>
            {importMutation.isPending && <span className="text-xs text-fg-muted">This can take up to a minute for several documents.</span>}
            {data && !data.aiAvailable && <span className="text-xs text-warning">AI is not configured; a basic profile will be built from your Profile page.</span>}
          </div>

          {report && report.length > 0 && (
            <ul className="space-y-1 text-xs">
              {report.map((r) => (
                <li key={r.name} className={r.error ? "text-danger" : "text-fg-muted"}>
                  {r.error ? "✕" : "✓"} {r.name}: {r.error || `${r.chars.toLocaleString()} characters read`}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {isLoading && <Loader2 className="mx-auto h-6 w-6 animate-spin text-fg-subtle" />}

      {career && (
        <>
          <nav className="sticky top-14 z-10 -mx-4 flex gap-1 overflow-x-auto border-b border-line bg-canvas/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#cp-${s.id}`} className="shrink-0 rounded-md px-2.5 py-1 text-xs text-fg-muted hover:bg-surface-2 hover:text-fg">
                {s.label}
              </a>
            ))}
          </nav>

          <Card id="cp-basics" className="scroll-mt-28">
            <CardHeader title="Contact & links" />
            <div className="px-5 pb-5">
              <BasicsEditor value={career.basics} onChange={(basics) => update({ basics })} />
            </div>
          </Card>

          <Card id="cp-summary" className="scroll-mt-28">
            <CardHeader title="Professional summary" description="A general summary. Each tailored resume gets its own version." />
            <div className="px-5 pb-5">
              <AutoTextarea value={career.summary} onChange={(summary) => update({ summary })} minRows={3} />
            </div>
          </Card>

          {(
            [
              ["experience", "Work experience", "Add role"],
              ["projects", "Projects", "Add project"],
              ["education", "Education", "Add degree"],
            ] as const
          ).map(([key, title, add]) => (
            <Card key={key} id={`cp-${key}`} className="scroll-mt-28">
              <CardHeader title={title} description={`${career[key].length} item${career[key].length === 1 ? "" : "s"}`} />
              <div className="px-5 pb-5">
                <EntryListEditor entries={career[key]} kind={key} onChange={(v) => update({ [key]: v })} addLabel={add} />
              </div>
            </Card>
          ))}

          <Card id="cp-skills" className="scroll-mt-28">
            <CardHeader title="Skills" description="Group them the way you would on a resume. Each resume reorders them for the target." />
            <div className="px-5 pb-5">
              <SkillGroupsEditor groups={career.skills} onChange={(skills) => update({ skills })} />
            </div>
          </Card>

          {(
            [
              ["certifications", "Certifications", "Add certification"],
              ["awards", "Awards & achievements", "Add award"],
              ["publications", "Publications", "Add publication"],
              ["volunteer", "Volunteering & leadership", "Add role"],
            ] as const
          ).map(([key, title, add]) => (
            <Card key={key} id={`cp-${key}`} className="scroll-mt-28">
              <CardHeader title={title} />
              <div className="px-5 pb-5">
                <EntryListEditor entries={career[key]} kind={key} onChange={(v) => update({ [key]: v })} addLabel={add} />
              </div>
            </Card>
          ))}

          <Card id="cp-more" className="scroll-mt-28">
            <CardHeader title="Languages & interests" />
            <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Languages</span>
                <TagInput values={career.languages} onChange={(languages) => update({ languages })} placeholder="English (Fluent)" />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-fg-muted">Interests</span>
                <TagInput values={career.interests} onChange={(interests) => update({ interests })} />
              </div>
            </div>
          </Card>

          <Card id="cp-facts" className="scroll-mt-28">
            <CardHeader
              title="Remembered answers"
              description="Answers you gave to the AI's questions. They are used for every future resume, so you are not asked twice."
            />
            <div className="space-y-2 px-5 pb-5">
              {career.facts.length === 0 && <p className="text-sm text-fg-subtle">Nothing yet. Answers appear here after you create a tailored resume.</p>}
              {career.facts.map((f) => (
                <div key={f.id} className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/50 p-3">
                  <div className="min-w-0 flex-1 text-sm">
                    {f.question && <p className="text-xs text-fg-muted">{f.question}</p>}
                    <p className="text-fg">{f.answer}</p>
                  </div>
                  <Button size="icon-sm" variant="ghost" aria-label="Forget this answer" onClick={() => update({ facts: career.facts.filter((x) => x.id !== f.id) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {career.sources.length > 0 && (
            <div className="text-xs text-fg-subtle">
              Built from:{" "}
              {career.sources.map((s) => (
                <Badge key={s.id} className="mr-1">
                  {s.label}
                </Badge>
              ))}
            </div>
          )}

          <div
            className={cn(
              "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur transition-transform lg:left-60",
              dirty ? "translate-y-0" : "translate-y-full"
            )}
          >
            <div className="mx-auto flex max-w-5xl items-center justify-between">
              <span className="text-sm text-fg">You have unsaved changes</span>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDraft(data?.career || null);
                    setDirty(false);
                  }}
                >
                  Discard
                </Button>
                <Button variant="primary" onClick={() => draft && saveMutation.mutate(draft)} loading={saveMutation.isPending}>
                  <Save className="h-4 w-4" /> Save profile
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
