import { ResumeFormat, ResumeTarget, TemplateId } from "@/types/resume";

/**
 * The "new tailored resume" form, kept in this browser while the candidate adds background to the
 * career profile, so they can come straight back to it.
 */
export interface ResumeDraft {
  source: "saved" | "paste" | "link" | "role";
  target: ResumeTarget;
  format: ResumeFormat;
  template: TemplateId;
  baseId: string;
  linkUrl: string;
  /** What the fit check said is missing, shown as prompts on the profile page. */
  gaps: string[];
  suggestion?: string;
  savedAt: string;
}

const KEY = "jr-resume-draft";

export function saveDraft(draft: Omit<ResumeDraft, "savedAt">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }));
  } catch {
    // Storage blocked: the candidate can still go back and re-enter the job.
  }
}

export function loadDraft(): ResumeDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as ResumeDraft;
    // Drafts older than two weeks are stale.
    return Date.now() - new Date(draft.savedAt).getTime() < 14 * 86_400_000 && draft.target?.jobTitle ? draft : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
