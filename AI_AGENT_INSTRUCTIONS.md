# 🤖 JobRadar — AI Agent & Developer Quick Reference Guide

> **Target Audience:** Any AI coding assistant (Antigravity, Claude, Cursor, Copilot) or human developer working on JobRadar.  
> **Read Time:** 60 seconds.

---

## 1. Project At A Glance

- **Repository:** JobRadar (`d:\CODES\PERSONAL PROJECTS\JobRadar`)
- **Framework:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4
- **State & Data Fetching:** TanStack React Query v5
- **Icons:** `lucide-react`
- **Data Persistence:** JSON files in `data/` (`jobs.json`, `profile.json`, `saved.json`, `sources.json`)
- **Zero Cost Philosophy:** Must remain 100% free to run. Only free APIs, free tiers, and open endpoints are allowed.

---

## 2. Directory Map

```
JobRadar/
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── applications/page.tsx # Kanban application pipeline
│   │   │   ├── discover/page.tsx     # Main live job discovery feed & filters
│   │   │   ├── profile/page.tsx      # Candidate skills matrix & preferences
│   │   │   ├── saved/page.tsx        # Bookmarked jobs
│   │   │   └── sources/page.tsx      # Configurable job boards & ATS domains
│   │   └── api/
│   │       ├── chat/route.ts         # Job copilot AI endpoint (cover letters, tips)
│   │       ├── jobs/route.ts         # GET filtered & sorted jobs
│   │       ├── jobs/discover/route.ts# POST triggers multi-source job fetch
│   │       ├── profile/route.ts      # Profile CRUD + rescore trigger
│   │       └── saved/route.ts        # Saved status CRUD
│   ├── components/
│   │   ├── jobs/                     # JobCard, JobModal, JobFilters, MatchBadge, etc.
│   │   ├── layout/                   # Header, Sidebar
│   │   └── profile/                  # SkillEditor
│   ├── services/
│   │   ├── ai/                       # Ollama / Gemini / Groq wrappers, scorer.ts
│   │   ├── discovery/                # Python worker (python_scraper.py)
│   │   └── jobs/                     # fetcher, normalizer, deduplicator, sources/
│   └── types/                        # TypeScript interfaces (job.ts, profile.ts, sources.ts)
├── data/                             # Local JSON databases (jobs.json, profile.json, etc.)
└── .env.local                        # API keys and environment variables
```

---

## 3. Critical Architectural Rules

1. **Next.js & React 19 Rules:**
   - Always verify rules in `AGENTS.md`.
   - Never call hooks conditionally (`job-modal.tsx` uses inner `JobModalContent` to obey rules of hooks).
   - In Next.js App Router, ensure all client components have `"use client";` at line 1.
2. **TypeScript & ESLint Quality:**
   - Run `npx tsc --noEmit` and `npm run lint` before finishing any task.
   - Maintain 0 TypeScript errors and 0 ESLint errors across all files.
3. **Data Integrity:**
   - Do NOT inject arbitrary skills (e.g. React/Node) into non-technical or data annotation jobs. Let the user's actual skills determine the match score.
   - If an API does not provide a salary, store `null` — do NOT invent arbitrary salary ranges.
   - Never overwrite existing saved job bookmarks during a discovery run.
4. **Direct URLs Only:**
   - Ensure `sourceUrl` points to the specific job listing (e.g. `boards.greenhouse.io/company/jobs/123` or `linkedin.com/jobs/view/123`), never just the root domain (`greenhouse.io`).

---

## 4. Environment Variables Checklist

```env
# Free AI Inference Keys
GEMINI_API_KEY=""       # Google AI Studio (1,500 free req/day)
GROQ_API_KEY=""         # Groq Cloud (14,400 free req/day)

# Local Ollama Fallback
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:7b-instruct-q4_k_m"

# Free Job Source Keys
THE_MUSE_API_KEY=""     # Free (3,600 req/hr)
ADZUNA_APP_ID=""        # Free (250 req/day)
ADZUNA_APP_KEY=""

PORT=3000
```

