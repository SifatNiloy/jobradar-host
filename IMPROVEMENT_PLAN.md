# 🚀 JobRadar — Improvement Plan & Implementation Roadmap

> **Target:** Transform JobRadar into a hyper-efficient, 100% free personal job search engine that helps you discover, filter, summarize, and apply to real, high-paying jobs every single day.

---

## 1. Core Objectives for Your Job Search Success

Because you are currently unemployed and need to make money as quickly as possible, JobRadar must serve two essential goals:
1. **Speed & Breadth:** Find real, active openings across software engineering (MERN, React, Node, Next.js, Python), Machine Learning/AI, and general remote opportunities (data annotation, QA, content, operations) within seconds.
2. **Quality & Direct Applications:** Provide a 3-bullet executive summary of each role, explain your match gap, generate a tailored cover letter pitch, and give you the direct link to the actual application page (never generic homepages).

---

## 2. Phased Implementation Roadmap

### Phase 1: AI Engine Modernization (Zero Cost)
*Replace slow local Ollama with Google AI Studio (Gemini 2.5/1.5 Flash) + Groq Cloud fallback.*

- [x] **Audit current Ollama wrapper** and fix hardcoded URLs and model names.
- [ ] **Create unified AI Service (`src/services/ai/ai-provider.ts`):**
  - **Tier 1:** Google AI Studio Gemini API (`GEMINI_API_KEY`). Generates rich 3-bullet summaries, calculates skill gap analysis, and powers the chat copilot with full job context.
  - **Tier 2:** Groq Cloud (`GROQ_API_KEY`). Provides ultra-fast (350+ tokens/sec) Llama 3.3 70B inference when Gemini is at rate limit.
  - **Tier 3:** Local Ollama (`http://localhost:11434`) as offline backup when working without internet.
- [ ] **Upgrade `api/chat/route.ts`:**
  - Support instant generation of:
    1. Tailored cover letter tailored to the specific job description and company.
    2. Resume bullet points to highlight.
    3. Top 5 interview questions & sample answers.
    4. Plain-English summary of the job responsibilities and daily tasks.

---

### Phase 2: Reliable, Multi-Source Job Discovery Pipeline
*Retire fragile DuckDuckGo HTML scraping in favor of high-throughput free APIs and ATS feeds.*

- [ ] **Integrate Tier 1 Free APIs (Zero Key Needed):**
  - **Jobicy API:** Filter by tags (`react`, `mern`, `python`, `data-entry`, `ai`) and geo (`worldwide`, `usa`, `europe`).
  - **RemoteOK API:** Clean stream of daily remote developer and tech openings.
  - **Arbeitnow API:** International remote and European openings with visa sponsorship data.
  - **Remotive API:** Software development and technology roles.
- [ ] **Integrate Tier 2 Free APIs (Free Keys):**
  - **The Muse API:** 3,600 req/hr; deep US and global corporate tech roles.
  - **Adzuna API:** 250 req/day; localized regional search across US, UK, Germany, India, and Canada.
- [ ] **ATS Direct Scraper (Greenhouse & Lever JSON APIs):**
  - Direct public endpoints for top tech companies (GitLab, Stripe, Supabase, Vercel, Automattic, etc.).
- [ ] **Python JobSpy Integration (Optional Background Worker):**
  - Use `python-jobspy` to pull real-time LinkedIn, Indeed, and ZipRecruiter postings for specific keywords without getting IP blocked.

---

### Phase 3: Advanced Filtering & Categorization

Current filters only allow basic search and seniority. We will expand the filter bar with instant presets:

1. **Role / Stack Category Presets:**
   - **MERN Stack** (`React`, `Next.js`, `Node.js`, `Express`, `MongoDB`)
   - **Full Stack / Software Engineering**
   - **Machine Learning & AI** (`Python`, `PyTorch`, `LLM`, `Prompt Engineering`)
   - **Data Annotation & Entry** (Accessible jobs with no CS degree requirement to start earning immediately)
   - **Python Developer** (`FastAPI`, `Django`, `Automation`, `Scraping`)
   - **Internship / Entry Level** (`Junior`, `Intern`, `Associate`, `0-1 years`)
2. **Strict Date Range Filters:**
   - `24 Hours` (Hot off the press — highest interview callback rate)
   - `3 Days Ago`
   - `7 Days Ago` (Active this week)
   - `30 Days`
   - `All Active`
3. **Smart Location Targeting:**
   - `🇧🇩 Bangladesh Only` (Local BD tech companies like Brain Station 23, Kaz Software, Enosis, plus BD-friendly remote)
   - `🌏 Worldwide / Remote (Work From Anywhere)`
   - `🇺🇸 USA / Remote`
   - `🇪🇺 Europe / Remote`
   - `🇮🇳 South Asia / Regional`

---

### Phase 4: Job Market Trends & Analytics Dashboard

Add a new tab `/trends` to the portal showing real-time market hiring intelligence:
- **Hiring Velocity by Region:** Compare monthly job volumes in Dhaka/Bangladesh vs South Asia vs USA vs Europe.
- **Top Demanded Skills:** Ranked list of technologies appearing in active postings this month (e.g., React: 42%, Python: 38%, TypeScript: 35%, Docker: 22%).
- **Salary Benchmarks:** Average disclosed compensation across Junior vs Mid vs Senior for selected skill sets.
- **Top Hiring Companies:** Real-time list of organizations with the highest number of open roles.

---

### Phase 5: Application Tracking & Direct Link Assurance

- **Persistent Job Storage:**
  - Fix discovery overwrite bug: fresh discovery runs should merge newly found jobs with existing ones, preserving bookmarks and application notes.
  - Add SQLite database backup via Prisma schema so you never lose application history.
- **Direct Application URL Guarantee:**
  - Inspect and sanitize every URL so it points directly to `boards.greenhouse.io/...`, `jobs.lever.co/...`, `linkedin.com/jobs/view/...`, or `company.com/careers/job-id`, never a generic root domain.
- **Kanban Board (`/applications`):**
  - Stages: `Saved` → `Targeting` → `Applied` → `Interviewing` → `Offer` → `Archived`.
  - Add quick action: "Export application list to CSV / Excel".

---

## 3. Immediate Quick Wins You Can Use Today

1. **Get Free Google AI Studio Key:**
   - Visit [aistudio.google.com](https://aistudio.google.com), log in with any Gmail, click **"Get API key"**, and copy it into `.env.local` as `GEMINI_API_KEY`.
2. **Get Free Groq Cloud Key:**
   - Visit [console.groq.com](https://console.groq.com), click **"API Keys"** → **"Create API Key"**, copy into `.env.local` as `GROQ_API_KEY`.
3. **Enjoy Instant Summarization:**
   - The app will automatically route summaries and cover letter drafts through Gemini and Groq at blinding speeds with zero cost.

