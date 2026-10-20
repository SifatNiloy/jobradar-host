# ⚡ JobRadar — 100% Free AI Job Discovery & Application Copilot

> **Your Personal, Zero-Cost Career Engine:** Real-time job discovery across software engineering, MERN stack, Python, Machine Learning/AI, data annotation, and remote gigs. Features 1-click executive summaries, skill gap scoring, application pitch generation, and direct apply links.

---

## 📖 Table of Contents

1. [Why JobRadar?](#-why-jobradar)
2. [Project Documentation Suite](#-project-documentation-suite)
3. [Zero-Cost Architecture](#-zero-cost-architecture)
4. [Free Job APIs & Aggregators](#-free-job-apis--aggregators)
5. [Free Cloud AI Engine (Google AI Studio + Groq)](#-free-cloud-ai-engine-google-ai-studio--groq)
6. [Filtering & Search Capabilities](#-filtering--search-capabilities)
7. [Quick Start & Setup](#-quick-start--setup)
8. [Codebase Health & Quality](#-codebase-health--quality)

---

## 🎯 Why JobRadar?

JobRadar is built specifically for **daily personal job-hunting and income generation**:
- **100% Free Forever:** Requires \$0.00 to run. No paid APIs, no subscriptions, no credit cards.
- **Direct Application URLs:** Every job card links directly to the verified individual job opening (`boards.greenhouse.io/...`, `jobs.lever.co/...`, `linkedin.com/jobs/view/...`), never a generic homepage.
- **Deep AI Job Summaries:** Replaces slow local Ollama with **Google AI Studio (Gemini 2.5/1.5 Flash)** and **Groq Cloud (Llama 3.3 70B)** to produce 3-bullet executive takeaways, tech requirement breakdowns, and tailored application cover letters in milliseconds.
- **No Injected Skills:** Match scores are based on your genuine profile skills and actual job descriptions.
- **Application Pipeline Kanban:** Save interesting jobs, track statuses (`Saved` → `Applied` → `Interviewing` → `Offers`), and store private interview notes.

---

## 📚 Project Documentation Suite

For deep architectural and technical analysis, refer to these dedicated markdown files:

| Document | Purpose |
|---|---|
| 📄 [`PROJECT_AUDIT.md`](./PROJECT_AUDIT.md) | In-depth audit of all 41 files; root causes of identical job cards, DuckDuckGo scraper limits, and local LLM latency |
| 📄 [`FREE_APIS_AND_AI_RESEARCH.md`](./FREE_APIS_AND_AI_RESEARCH.md) | Exhaustive research on free job search APIs (Arbeitnow, RemoteOK, Jobicy, Remotive, The Muse, Adzuna) and free cloud LLMs (Google AI Studio, Groq Cloud, OpenRouter) |
| 📄 [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) | Actionable implementation roadmap for advanced filters (MERN, Python, ML, Data Annotation, 3d/7d dates) and Job Trends Dashboard |
| 📄 [`AI_AGENT_INSTRUCTIONS.md`](./AI_AGENT_INSTRUCTIONS.md) | 60-second cheatsheet for any AI agent or developer to understand the codebase and conventions instantly |

---

## 🏗️ Zero-Cost Architecture

```mermaid
flowchart TD
    Profile["My Skills Matrix & Profile (/profile)"] --> Aggregator["Next.js Job Aggregator (fetcher.ts)"]

    subgraph FreeJobSources["100% Free Job Feeds (Zero Cost)"]
        J1["Jobicy API (Tags: React, Python, Dev)"]
        J2["RemoteOK API (Remote Roles)"]
        J3["Arbeitnow API (EU & Global Remote)"]
        J4["Remotive API (Software & Tech)"]
        J5["The Muse API (3,600 req/hr free)"]
        J6["Adzuna API (Regional Multi-Country)"]
        J7["Greenhouse & Lever Direct ATS Feeds"]
    end

    Aggregator --> FreeJobSources
    FreeJobSources --> Normalize["Normalizer & Deduplicator"]

    subgraph FreeAIEngine["AI Intelligence Layer"]
        Normalize --> AISwitch{"Configured Key?"}
        AISwitch -- "GEMINI_API_KEY Set" --> Gemini["Google AI Studio (Gemini Flash)<br/>1,500 Free Req/Day • 1M Context"]
        AISwitch -- "GROQ_API_KEY Set" --> Groq["Groq Cloud (Llama 3.3 70B)<br/>14,400 Free Req/Day • 500 tok/sec"]
        AISwitch -- "Offline Fallback" --> Ollama["Local Ollama<br/>(qwen2.5 / llama3.1)"]
    end

    Gemini --> UI["Discovery Dashboard (/discover) & Job Modal Copilot"]
    Groq --> UI
    Ollama --> UI
```

---

## 🌐 Free Job APIs & Aggregators

Instead of brittle DuckDuckGo web scraping, JobRadar combines official, free APIs and open ATS endpoints:

1. **Jobicy API (`jobicy.com`):** Open JSON endpoint filtering by tag (`react`, `mern`, `python`, `dev`) and geo (`anywhere`, `usa`, `europe`).
2. **Arbeitnow API (`arbeitnow.com`):** Direct ATS-sourced jobs (Lever, Greenhouse, SmartRecruiters) with visa sponsorship and remote tags.
3. **RemoteOK API (`remoteok.com`):** Rolling stream of tech, software engineering, and digital remote jobs.
4. **Remotive API (`remotive.com`):** Curated developer listings with clear candidate geographic restrictions.
5. **The Muse API (`themuse.com`):** 3,600 free requests/hour for US and global startup & tech openings.
6. **Direct ATS Feeds:** Greenhouse (`boards-api.greenhouse.io`) and Lever (`api.lever.co`) public endpoints for top companies.

---

## 🤖 Free Cloud AI Engine (Google AI Studio + Groq)

### 1. Google AI Studio (Gemini 2.5/1.5 Flash) — Recommended
- **Cost:** 100% Free (No credit card required).
- **Free Quota:** **1,500 requests per day**, 15 RPM.
- **Context Window:** **1,000,000 tokens** (Reads entire job descriptions, company history, and your resume with zero truncation).
- **Sign up:** [aistudio.google.com](https://aistudio.google.com) → click "Get API Key".

### 2. Groq Cloud (Llama 3.3 70B & 3.1 8B) — Blazing Speed
- **Cost:** 100% Free (No credit card required).
- **Free Quota:** **14,400 requests per day**, 30 RPM.
- **Speed:** 350–500 tokens/second (Instantaneous cover letter generation).
- **Sign up:** [console.groq.com](https://console.groq.com) → click "API Keys".

---

## 🔍 Filtering & Search Capabilities

- **Location Targeting:** `🇧🇩 Bangladesh` (local tech giants & BD-eligible remote), `🌍 Worldwide / Remote`, `🇺🇸 USA`, `🇬🇧 UK`, `🇩🇪 Germany`, `🇨🇦 Canada`, `🇮🇳 India`, and 40+ countries.
- **Work Type:** Remote, Hybrid, On-site.
- **Seniority:** Junior / Entry-level, Mid-level, Senior / Lead.
- **AI Match Score:** 70%+, 80%+, 90%+.
- **Date Range:** 24 Hours, 3 Days, 7 Days, 30 Days, All.
- **Sorting:** Newest First, Best AI Match, Highest Disclosed Salary.

---

## 🚀 Quick Start & Setup

### 1. Clone & Install Dependencies
```bash
git clone <repo-url>
cd JobRadar
npm install
```

### 2. Configure Environment (`.env.local`)
Create or edit `.env.local` with your free API keys:
```env
# Free Google AI Studio API Key (Get at: https://aistudio.google.com)
GEMINI_API_KEY=""

# Free Groq Cloud API Key (Get at: https://console.groq.com)
GROQ_API_KEY=""

# Optional Free Job APIs
THE_MUSE_API_KEY=""
ADZUNA_APP_ID=""
ADZUNA_APP_KEY=""

# Local Ollama Fallback (Optional)
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:7b-instruct-q4_k_m"

PORT=3000
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🛡️ Codebase Health & Quality

- **TypeScript:** `npx tsc --noEmit` — ✅ **0 errors**
- **ESLint:** `npm run lint` — ✅ **0 errors, 0 warnings**
- **React 19 & Next.js 16:** Fully compliant with Next.js App Router and React rules of hooks.
