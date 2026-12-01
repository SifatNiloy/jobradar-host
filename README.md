# JobRadar

A personal job-search copilot in two parts:

1. **Telegram alerts** (`scripts/job_alert.ts`) run on GitHub Actions twice a day. They scan job sources, apply strict personal filters (Dhaka / worldwide-remote, seniority, freshness, no duplicates) and send new matches to Telegram.
2. **The web app** (Next.js, runs locally) for browsing everything that was found, tracking applications, building tailored resumes and practising interviews. It is broader and less filtered than the alerts.

Everything runs on free tiers: free job APIs and feeds, and Google AI Studio (Gemini) for AI features. Without a Gemini key the app still works using rule-based fallbacks.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

Create `.env.local`:

```env
# Google AI Studio keys (https://aistudio.google.com). Several keys are rotated when one hits its rate limit.
GEMINI_API_KEY_1=""
GEMINI_API_KEY_2=""

# Optional local fallback
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:7b-instruct-q4_k_m"

# Only needed to run the Telegram alert locally (npm run alert)
TELEGRAM_BOT_TOKEN=""
TELEGRAM_CHAT_ID=""
```

Some scanners (web search, BD direct posts, government circulars) are Python scripts: `pip install ddgs bs4`.

## Web app pages

| Page | What it does |
| --- | --- |
| **Discover** | Search every collected job. Server-side filtering and pagination (12/24/48 per page), facet counts, grid or list view, and filters kept in the URL so reloads and back/forward work. "Scan for new jobs" runs in the background; you can keep browsing. |
| **Govt & bank jobs** | Bangladesh government, BPSC, Bangladesh Bank / BSCS and bank circulars with deadline tracking (open / closing soon / expired). |
| **BD direct radar** | Hiring posts from Bangladeshi Facebook groups, LinkedIn posts and career portals. Freshness is computed from the post date. |
| **Application tracker** | Saved jobs with status (Saved → Applied → Interviewing → Offer), notes and quick links. |
| **Resume builder** | Tailored, ATS-friendly resumes and CVs. See below. |
| **Job fit analyzer** | Check any job link or description against your profile. |
| **Mock interview** | Voice interview practice with scoring. |
| **Profile & skills / AI memory** | Your skills, uploaded resumes and the facts the AI remembers about you. |

## Resume builder

1. **Career profile** (`/resume-builder/profile`): upload one or more old resumes (PDF, DOCX, TXT, MD), optionally reuse the resumes from your Profile page, and write anything they leave out. Gemini merges everything into one master profile that you can review and edit.
2. **Target** (`/resume-builder/new`): a job from your tracker, a pasted description, a job link, or just a role such as "QA Engineer" or "Operations Executive". Choose **Resume** (one page) or **CV** (multi-page) and a template.
3. **Questions**: the AI compares the target with your profile and asks multiple-choice questions (each with a free-text answer) about gaps, such as metrics, relevant experience or tools. One question always lists the job's skills that are missing from your profile, so you can confirm only the ones you really have. Answers are remembered for future resumes.
4. **Editor** (`/resume-builder/[id]`): live preview with page-break guides; edit every section; reorder, hide and add sections; AI rewrite per bullet (stronger, measurable, keywords, shorter); summary options; cover letter; undo/redo; autosave.
   - **Design**: 6 ATS-safe templates (Classic, Modern, Compact, Executive, Technical, Academic CV), 7 fonts, size, spacing, margins, accent color, A4 / US Letter, date format, and links as clickable labels ("LinkedIn") or short URLs.
   - **ATS check**: keyword coverage against the job plus checks for contact details, headings, dates, measurable impact, action verbs, bullet length and one-page length. Missing keywords can be added in one click (after you confirm you have the skill).
   - **Fit to one page** shrinks spacing, margins and font size step by step until the resume fits.
   - **Export**: PDF (browser "Save as PDF": real text and clickable links), Word `.docx` with live hyperlinks, plain text, and JSON backup.

The AI is instructed never to invent employers, dates, degrees, tools or numbers. Any skill it uses that does not appear in your profile or answers is listed at the top of the editor for you to keep or remove.

## Telegram alerts

`.github/workflows/job_alert.yml` runs `npx tsx scripts/job_alert.ts` at 05:45 and 17:45 Bangladesh time (and on manual dispatch). It needs repository secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` and `GEMINI_API_KEY` (optionally `_1`…`_3`). Sent job IDs are stored in `data/notified_jobs.json`, which the workflow commits back so a job is never sent twice.

## Jobs that are never shown

These apply to both the web app and the Telegram alert (`src/services/jobs/blocked_jobs.ts`):

- postings from the SME Careers platform;
- sales and marketing roles, judged by the title (developer and data roles on sales or marketing products are kept). The alert's AI screen also checks the main duties;
- jobs whose highest stated monthly salary is below Tk 18,000. Jobs with no stated figure, only a minimum, or pay in another currency are kept.

The web app only hides these jobs; they stay in `data/`.

## Data

All app data lives in `data/` as JSON files (git-ignored except `notified_jobs.json`): `jobs.json`, `saved.json`, `profile.json`, `career_profile.json`, `resumes.json`, `bd_govt_jobs.json`, `direct_jobs.json`, `memory.json`, `interviews.json`. Writes are atomic, so a crash cannot corrupt a file. Back the folder up if you care about your history.

## Development

```bash
npx tsc --noEmit     # type check
npm run lint         # ESLint
npm run build        # production build
npm run alert        # run the Telegram alert locally (sends real messages)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.
