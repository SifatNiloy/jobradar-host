# Architecture

Written for anyone (human or AI agent) changing this codebase. Read `AGENTS.md` first: this is Next.js 16, so check `node_modules/next/dist/docs/` before using a Next API.

## Overview

```mermaid
flowchart LR
  subgraph Sources["Job sources"]
    APIs["Remote boards & ATS APIs"]
    LI["LinkedIn guest search"]
    BD["Bdjobs, BD companies, banks"]
    PY["Python scrapers (web search, FB/LinkedIn posts, govt circulars)"]
  end

  Sources --> Fetcher["services/jobs/fetcher.ts\nnormalize · verify · dedupe · score"]
  Fetcher --> Alert["scripts/job_alert.ts\n(GitHub Actions → Telegram)"]
  Fetcher --> Runner["server/jobs/discovery_runner.ts\n(background scan)"]
  Runner --> Store[("data/*.json\nserver/json-store.ts")]
  Store --> Query["server/jobs/job_query.ts\nindex · filter · facets · paginate"]
  Query --> API["/api/jobs"] --> UI["Discover / Tracker UI"]

  Store --> Resume["server/resume/*\ncareer · tailor · assist · docx"]
  Resume --> RAPI["/api/resume/*"] --> RUI["Resume builder UI"]
  Gemini["Gemini (services/ai/gemini.ts)"] -.-> Fetcher
  Gemini -.-> Resume
```

The Telegram alert and the web app share the source adapters, normalizer, verifier and `listing_rules.ts`. **Change shared modules carefully**: the alert runs unattended in CI, and its behavior (filters, de-duplication) is tuned. Alert-only rules live in `src/services/alert/`.

## Persistence: `src/server/json-store.ts`

- `readJson` caches parsed files in memory and re-reads only when mtime or size changes. `jobs.json` (~5 MB) is parsed once, not per request. Returned values are shared: **do not mutate them**.
- `writeJson` writes a temp file and renames it (atomic). `updateJson` does a synchronous read-modify-write on a private copy, so concurrent requests cannot lose updates.
- `runExclusive(key, task)` prevents two long scans of the same kind from overlapping.
- `src/lib/storage.ts` keeps the original function names (`getStoredJobs`, `getStoredProfile`, …) on top of the store, because the alert pipeline imports them.

## Jobs

- `services/jobs/listing_rules.ts`: the single definition of closed/junk/expired postings and location scopes (Bangladesh eligibility, worldwide remote, countries).
- `server/jobs/job_query.ts`: builds an index per data version (search text, posted time, deadline, static listability). Track membership and resume-specific scores are cached per version. `queryJobs` returns one page of slim `JobListItem`s with facet counts. Facets are computed as if their own filter were off. `getJobById` returns the full job.
- `server/jobs/discovery_runner.ts`: scans run in the background on the server; the client starts one with `POST /api/jobs/discover` and polls `GET` until `running` is false. State lives on `globalThis` so it survives module reloads.
- `server/jobs/rescore.ts`: recomputes heuristic match scores and merges them by job id, so a rescore never overwrites jobs added by a concurrent scan.

## Resume builder

Data model in `src/types/resume.ts`:

- **CareerProfile** (`data/career_profile.json`): master record (basics, experience, projects, education, skills, certifications, …) plus `sources` (extracted text of uploaded resumes) and `facts` (remembered answers).
- **ResumeDocument** (`data/resumes.json`): one tailored resume or CV with `target`, `analysis`, `answers`, `basics`, ordered `sections` and `design`.

Pipeline (`src/server/resume/`):

1. `extract.ts` reads PDF (unpdf + fallbacks in `lib/pdf-parser.ts`), DOCX (mammoth) or text.
2. `career.ts` merges all sources into the career profile with Gemini, with a rule-based fallback from `profile.json`.
3. `tailor.ts`
   - `analyzeTarget` produces keywords, strengths, gaps, a section order and clarifying questions. It also adds a deterministic "which of these missing skills have you used?" question.
   - `generateTailored` writes the sections. Without AI it uses `lib/resume/assemble.ts`, which ranks entries and bullets by keyword relevance.
   - `findUnverifiedSkills` lists skills in the output that are absent from the profile and answers; the editor shows them for review.
4. `assist.ts`: per-bullet rewrites, summary options, bullet suggestions and cover letters.
5. `docx.ts`: Word export using the `docx` package, mirroring the template, with hyperlinks.

Every prompt includes `TRUTHFULNESS_RULES` from `ai.ts`. AI calls use `quotaWaitCycles: 0` so the UI fails fast instead of waiting a minute on rate limits (the alert keeps the default wait).

Rendering (`src/components/resume/`):

- `resume-paper.tsx` is the single renderer used by the live preview, template thumbnails and `/resume-print/[id]`, so the PDF matches the preview. It outputs semantic HTML (h1/h2/ul/a), a single column and inline styles independent of the app theme.
- `resume-preview.tsx` scales to fit, measures content height and draws page-break guides.
- `lib/resume/ats.ts` is a pure, client-side ATS report recomputed on every edit.
- PDF export opens `/resume-print/[id]?auto=1`, which sets `@page` size and margins and calls `window.print()`.

## UI system

- Semantic color tokens in `src/app/globals.css` (`bg-surface`, `text-fg`, `border-line`, `bg-accent`, …) switch with `data-theme` on `<html>`. New UI should use only these.
- Primitives live in `src/components/ui/` (`button`, `primitives`, `overlay` for Sheet/Popover, `pagination`). The shell (sidebar, mobile drawer, top bar) is `src/components/shell/`.
- List pages keep filters and the current page in the URL with `hooks/use-url-state.ts`, and wrap the view in `<Suspense>` because of `useSearchParams`.
- **Legacy layer**: profile, memory, analyzer, interview and the job/govt/direct modals still use raw `slate-*` classes. They are wrapped in `.legacy-ui`, which inverts the slate and dark-tint palettes in light mode. When rewriting one of them with tokens, drop the wrapper.

## Checks before finishing a change

```bash
npx tsc --noEmit && npm run lint && npm run build
```
