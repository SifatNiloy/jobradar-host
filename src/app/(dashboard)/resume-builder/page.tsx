"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookUser,
  Copy,
  Download,
  FileText,
  FileUp,
  Link2,
  MessageSquareText,
  ScrollText,
  MoreHorizontal,
  Plus,
  FilePlus2,
  Target,
  Trash2,

  AlertTriangle,
  TrendingUp,
} from "lucide-react";
import { CareerProfile, ResumeDocumentSummary, SkillInsights } from "@/types/resume";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, ProgressRing, Skeleton } from "@/components/ui/primitives";
import { MenuItem, Popover, Sheet } from "@/components/ui/overlay";
import { UploadResume } from "@/components/resume/upload-resume";
import { SavedLinksSheet } from "@/components/resume/saved-links";
import { getTemplate } from "@/lib/resume/templates";
import { timeAgo } from "@/lib/job-format";
import { downloadUrl } from "@/lib/download";

interface CareerResponse {
  career: CareerProfile | null;
  profileResumes: { id: string; label: string; fileName?: string; chars: number }[];
  aiAvailable: boolean;
}

const STEPS = [
  { icon: BookUser, title: "Build your career profile", text: "Upload one or more old resumes and write anything they leave out. AI merges it into one master profile." },
  { icon: Target, title: "Pick a target", text: "A job from JobRadar, a pasted job description or link, or just a role such as “QA Engineer” or “Operations Executive”." },
  { icon: MessageSquareText, title: "Check fit, answer questions", text: "It tells you honestly how well you match, then asks multiple-choice questions about gaps. Answers are remembered." },
  { icon: Download, title: "Edit, check and export", text: "Choose an ATS-friendly template, fix anything the ATS check flags, and download PDF or Word." },
];

export default function ResumeBuilderHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);

  const { data: careerData, isLoading: careerLoading } = useQuery<CareerResponse>({
    queryKey: ["resume-career"],
    queryFn: async () => (await fetch("/api/resume/career")).json(),
  });
  const { data: docsData, isLoading: docsLoading } = useQuery<{ documents: ResumeDocumentSummary[] }>({
    queryKey: ["resume-docs"],
    queryFn: async () => (await fetch("/api/resume/documents")).json(),
  });

  const createDoc = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch("/api/resume/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create the document");
      return data.document as { id: string };
    },
    onSuccess: (doc, vars) => {
      queryClient.invalidateQueries({ queryKey: ["resume-docs"] });
      if (vars.action === "duplicate") toast.success("Copy created");
      else router.push(`/resume-builder/${doc.id}`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const deleteDoc = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/resume/documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      toast("Document deleted");
      queryClient.invalidateQueries({ queryKey: ["resume-docs"] });
    },
  });

  const career = careerData?.career;
  const { data: insightsData } = useQuery<{ insights: SkillInsights }>({
    queryKey: ["skill-insights"],
    queryFn: async () => (await fetch("/api/resume/insights")).json(),
  });
  const insights = insightsData?.insights;
  const topGaps = (insights?.missing || []).filter((d) => d.status !== "ignored" && d.type !== "soft").slice(0, 6);

  const docs = docsData?.documents || [];
  const guessedLinks = career?.basics.links.filter((l) => l.unverified).length || 0;
  const counts = career
    ? [
        { n: career.experience.length, l: "roles" },
        { n: career.projects.length + career.workprojects.length, l: "projects" },
        { n: career.education.length, l: "degrees" },
        { n: career.skills.reduce((s, g) => s + g.skills.length, 0), l: "skills" },
        { n: career.facts.length, l: "remembered answers" },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Resume builder"
        description="Create a tailored, ATS-friendly resume or CV for every job, from one career profile."
        actions={
          <>
            <Button onClick={() => setUploadOpen(true)} title="Turn your current resume into an editable one">
              <FileUp className="h-4 w-4" /> Upload current resume
            </Button>
            <Button
              onClick={() => createDoc.mutate({ action: "from-profile", format: "resume", template: "classic" })}
              loading={createDoc.isPending && createDoc.variables?.format === "resume"}
              title="A general resume from your career profile, without tailoring"
            >
              <FileText className="h-4 w-4" /> General resume
            </Button>
            <Button
              onClick={() => createDoc.mutate({ action: "from-profile", format: "cv", template: "photo", title: "Curriculum Vitae" })}
              loading={createDoc.isPending && createDoc.variables?.format === "cv"}
              title="A complete CV with everything in your career profile"
            >
              <ScrollText className="h-4 w-4" /> General CV
            </Button>
            <ButtonLink href="/resume-builder/new" variant="primary">
              <FilePlus2 className="h-4 w-4" /> New tailored resume
            </ButtonLink>
          </>
        }
      />

      {/* Career profile */}
      <Card className="p-5">
        {careerLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/12 text-accent">
                <BookUser className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Career profile {career ? <Badge tone="success" className="ml-1.5">Ready</Badge> : <Badge tone="warning" className="ml-1.5">Not set up</Badge>}
                </h2>
                {career ? (
                  <>
                    <p className="mt-0.5 text-sm text-fg-muted">
                      {career.basics.name || "Unnamed"} · {career.basics.headline || "No headline"} · updated {timeAgo(career.updatedAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {counts.map((c) => (
                        <Badge key={c.l}>
                          {c.n} {c.l}
                        </Badge>
                      ))}
                      <Badge>{career.sources.length} source documents</Badge>
                    </div>
                  </>
                ) : (
                  <p className="mt-0.5 max-w-xl text-sm text-fg-muted">
                    Your master record of everything you have done. Every tailored resume is written from it.
                    {careerData?.profileResumes.length ? ` ${careerData.profileResumes.length} resumes from your Profile page can be imported in one click.` : ""}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              {career && (
                <Button onClick={() => setLinksOpen(true)}>
                  {guessedLinks ? <AlertTriangle className="h-4 w-4 text-warning" /> : <Link2 className="h-4 w-4" />}
                  My links{guessedLinks ? ` · check ${guessedLinks}` : ""}
                </Button>
              )}
              <ButtonLink href="/resume-builder/profile" variant={career ? "secondary" : "primary"}>
                {career ? "Edit profile" : "Set up profile"}
              </ButtonLink>
            </div>
          </div>
        )}
        {careerData && !careerData.aiAvailable && (
          <p className="mt-4 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-fg">
            No Gemini API key found. The builder still works with rule-based assembly, but AI writing, questions and rewrites need
            <code className="mx-1 rounded bg-surface-3 px-1">GEMINI_API_KEY</code> in <code className="rounded bg-surface-3 px-1">.env.local</code>.
          </p>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/12 text-accent">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-fg">
                Skill insights {insights?.totalJobs ? <Badge className="ml-1.5">{insights.totalJobs} jobs analyzed</Badge> : null}
              </h2>
              {insights?.totalJobs ? (
                <>
                  <p className="mt-0.5 text-sm text-fg-muted">
                    {topGaps.length ? "Most requested skills your profile does not show yet:" : "Your profile covers the hard skills these jobs ask for."}
                  </p>
                  {topGaps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {topGaps.map((d) => (
                        <Badge key={d.key} tone={d.status === "learning" ? "accent" : "warning"}>
                          {d.skill} · {d.jobs}/{insights.totalJobs}
                        </Badge>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-0.5 max-w-xl text-sm text-fg-muted">
                  Track which skills the jobs you want ask for most, and what to learn next. Every job you check here is counted.
                </p>
              )}
            </div>
          </div>
          <ButtonLink href="/resume-builder/insights" variant="secondary" className="shrink-0">
            Open skill insights
          </ButtonLink>
        </div>
      </Card>

      <Sheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        side="center"
        widthClass="max-w-xl"
        title="Upload your current resume"
        description="It becomes an editable document with the same content and links."
      >
        <div className="px-5 py-4">
          <UploadResume onImported={(doc) => router.push(`/resume-builder/${doc.id}`)} />
        </div>
      </Sheet>
      {career && <SavedLinksSheet open={linksOpen} onClose={() => setLinksOpen(false)} career={career} />}

      {/* Documents */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg">Your resumes & CVs</h2>
          {docs.length > 0 && (
            <span className="text-xs text-fg-subtle">
              {docs.length} document{docs.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {docsLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <Card>
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No resumes yet"
              description="Start with a target role or job. The builder asks what it needs to know, then writes a first draft you can edit."
              action={
                <ButtonLink href="/resume-builder/new" variant="primary">
                  <Plus className="h-4 w-4" /> Create your first resume
                </ButtonLink>
              }
            />
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((d) => (
              <Card key={d.id} className="group relative flex flex-col p-4 transition-colors hover:border-line-strong">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => router.push(`/resume-builder/${d.id}`)}
                      className="text-left text-sm font-semibold text-fg after:absolute after:inset-0 hover:text-accent"
                    >
                      <span className="line-clamp-2">{d.name}</span>
                    </button>
                    <p className="mt-0.5 truncate text-xs text-fg-muted">
                      {d.targetTitle}
                      {d.company ? ` · ${d.company}` : ""}
                    </p>
                  </div>
                  <ProgressRing value={d.atsScore ?? 0} size={40} stroke={3.5} className="shrink-0" />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone={d.format === "cv" ? "info" : "accent"}>{d.format === "cv" ? "CV" : "Resume"}</Badge>
                  <Badge>{getTemplate(d.template).name}</Badge>
                  {d.generatedBy === "ai" && <Badge tone="success">AI tailored</Badge>}
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[11px] text-fg-subtle">Edited {timeAgo(d.updatedAt)}</span>
                  <Popover
                    align="end"
                    trigger={({ toggle }) => (
                      <Button size="icon-sm" variant="ghost" onClick={toggle} aria-label="Document actions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    )}
                  >
                    {(close) => (
                      <>
                        <MenuItem icon={<Copy className="h-4 w-4" />} onClick={() => { close(); createDoc.mutate({ action: "duplicate", sourceId: d.id }); }}>
                          Duplicate
                        </MenuItem>
                        <MenuItem
                          icon={<Download className="h-4 w-4" />}
                          onClick={() => {
                            close();
                            downloadUrl(`/api/resume/documents/${d.id}/export?format=docx`);
                          }}
                        >
                          Download Word (.docx)
                        </MenuItem>
                        <MenuItem
                          icon={<Trash2 className="h-4 w-4" />}
                          danger
                          onClick={() => {
                            close();
                            if (confirm(`Delete “${d.name}”? This cannot be undone.`)) deleteDoc.mutate(d.id);
                          }}
                        >
                          Delete
                        </MenuItem>
                      </>
                    )}
                  </Popover>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-fg">How it works</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Card key={s.title} className="p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold text-fg">{i + 1}</span>
                <s.icon className="h-4 w-4 text-accent" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-fg">{s.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-fg-muted">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
