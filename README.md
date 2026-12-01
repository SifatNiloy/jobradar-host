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
| **Resume builder** | Tailored, ATS-friendly resumes and CVs, with an honest fit check for each job. See below. |
| **Skill insights** | Which skills and qualifications the jobs you analyze ask for most, what you already have, and an AI learning plan. |
| **Job fit analyzer** | Check any job link or description against your profile. |
| **Mock interview** | Voice interview practice with scoring. |
| **Profile & skills / AI memory** | Your skills, uploaded resumes and the facts the AI remembers about you. |

## Resume builder

**Ways to start**

- **Upload current resume**: turns a PDF, Word or text file into an editable resume with the same content and links.
- **New tailored resume**: pick a target (a saved job, a pasted description, a job link, or just a role such as "QA Engineer"), optionally build on a resume you already have, answer a few multiple-choice questions, and edit the draft.
  - **Fit check first**: before writing anything, the AI says honestly how well you match (strong, good, partial, weak, with a 0–100 score), why, and which requirements you do not show (for example a mandatory B.Ed for a teaching post). For partial and weak matches it asks whether to **add background first** (opens the career profile with the missing requirements as writing prompts, then brings you back and checks again) or **proceed anyway**.
- **General resume / General CV**: everything from your career profile, without tailoring.

**Career profile** (`/resume-builder/profile`) is the master record: contact details, photo, links, experience, projects, education, skills, training, memberships, personal details and references. Upload old resumes there and Gemini merges them into it.

**Links**

- Type each address once. Links entered in any resume (or under **My links**) are saved to the career profile, copied to your other resumes and added to new ones. Deleting a link under My links or the career profile removes it everywhere; deleting it inside one resume affects only that resume.
- Header links, project and company links (live preview, GitHub, certificate) and clickable company or university names are supported.
- Uploaded PDF and Word files keep their embedded links. The app only accepts addresses that appear in your files or that you type; older AI-guessed ones are marked "check this link".

**Editor** (`/resume-builder/[id]`): live preview with real page breaks, autosave, undo/redo.

- **Content**: edit, reorder, hide and add sections; AI rewrite per bullet; per entry and per section extra spacing, new-page breaks and company-name position.
- **Design**: 15 templates. Resume: Classic, Modern, Compact, Minimal, Elegant, Bold, Timeline, Corporate, Executive, Technical, Academic. CV: Professional, Modern CV, Formal and Detailed. A template is only a starting point. **Style: mix and match** changes the header (simple, double line, contact on the right, tinted box, solid color), section headings (9 styles), skills layout (lines, dots, two columns, boxes), bullet character and the "Tech:" line on their own.
  - Layout: company/university name on the same or next line; dates on the right, in a left column, after the title or on their own line; link placement.
  - Spacing between sections, headings, entries and bullets; side and top margins; 11 fonts, sizes, colors, A4 / US Letter; photo shape, size and side.
  - **Links** are never underlined. **Link color: Colored** (recommended, since color is then the only sign a word is clickable) or **Same as text**.
  - **Header details**: show or hide the headline, email, phone, location or any single link; choose the separator; put links on their own line.
- **Two kinds of project**: **Professional Projects** (built at a company) and **Personal Projects**. Company projects can have their own section or be listed under the matching job. Any entry can be hidden from one resume, added back from the career profile, or switched between the two kinds.
- **Header links are for your profiles** (LinkedIn, GitHub, portfolio). A project address found there is offered a move to a company or personal project, applied to the career profile and every resume.
- **Resume vs CV**: switching to CV applies a CV layout and can add everything from your profile plus Personal Details, References and Declaration.
- **ATS check**, **Fit to one page**, cover letter.
- **Export**: PDF (browser "Save as PDF": real text and clickable links), Word `.docx`, plain text, JSON backup.

**Skill insights** (`/resume-builder/insights`): every real job posting you check is saved with the skills and qualifications it asks for. The page adds them up across all jobs.
- **What to learn or show next**: hard skills, soft skills and qualifications your profile does not show, ranked by how many jobs ask for them ("wanted by 20 of 50 jobs, required in 12"). Mark each one **I have this** (adds it to your career profile) or **Learning**, or **Remove** it from the list (with undo and restore).
- Your strengths in demand, the roles you are targeting with their average fit, and the list of analyzed jobs (start a resume from any of them, or remove it).
- **Add jobs** without making a resume: paste postings one after another, or analyze your saved jobs in one go.
- **Your learning plan**: an AI mentor's plan based on all analyzed jobs (where you stand, what to learn first and how, how to show soft skills).

The AI is instructed never to invent employers, dates, degrees, tools, numbers or web addresses. Any skill it uses that does not appear in your profile or answers is listed at the top of the editor for you to keep or remove. Photos, personal details and references are not sent to the AI writer (a resume you upload is read by the AI as it is).

## Telegram alerts

`.github/workflows/job_alert.yml` runs `npx tsx scripts/job_alert.ts` at 05:45 and 17:45 Bangladesh time (and on manual dispatch). It needs repository secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` and `GEMINI_API_KEY` (optionally `_1`…`_3`). Sent job IDs are stored in `data/notified_jobs.json`, which the workflow commits back so a job is never sent twice.

## Jobs that are never shown

These apply to both the web app and the Telegram alert (`src/services/jobs/blocked_jobs.ts`):

- postings from the SME Careers platform;
- sales and marketing roles, judged by the title (developer and data roles on sales or marketing products are kept). The alert's AI screen also checks the main duties;
- jobs whose highest stated monthly salary is below Tk 18,000. Jobs with no stated figure, only a minimum, or pay in another currency are kept.

The web app only hides these jobs; they stay in `data/`.

## Data

All app data lives in `data/` as JSON files (git-ignored except `notified_jobs.json`): `jobs.json`, `saved.json`, `profile.json`, `career_profile.json`, `resumes.json`, `bd_govt_jobs.json`, `direct_jobs.json`, `memory.json`, `interviews.json`. Writes are atomic, so a crash cannot corrupt a file. Back the folder up if you care about your history. Set `JOBRADAR_DATA_DIR` to run the app against a copy.

## Development

```bash
npx tsc --noEmit     # type check
npm run lint         # ESLint
npm run build        # production build
npm run alert        # run the Telegram alert locally (sends real messages)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.
