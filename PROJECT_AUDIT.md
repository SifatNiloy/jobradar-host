# 🔍 JobRadar — Comprehensive Codebase Audit & Root-Cause Analysis

> **Date:** October 20, 2026  
> **Status:** Completed Audit  
> **Author:** Antigravity AI Engineering Team  
> **Scope:** Full Project Analysis (41 source files, configuration, data layer, AI pipeline, scraper)

---

## Executive Summary

JobRadar was conceived as an autonomous AI job discovery portal. However, in its current state, users experience severe friction:
1. **"All job postings look the same or irrelevant"** — Heuristic fallback logic and default skill injections mask underlying data issues.
2. **DuckDuckGo scraper fails frequently** — Search engine IP rate-limiting, CAPTCHAs, bot blocks, and inaccurate HTML parsing return empty or stale snippet data.
3. **Local Ollama model (llama3.1:8b / qwen2.5:7b) is slow and gives shallow summaries** — Runs at low tokens/sec on consumer hardware, context is clipped to 800 characters, and it often times out or falls back to generic templates.
4. **Data disappears on every discovery run** — Discovery clears stored jobs on each run, orphaning saved job bookmarks.
5. **Fabricated salary numbers** — Several API sources invent salary figures (e.g. $70k–$115k) when APIs return null.

This document breaks down every underlying flaw and explains the architectural solutions.

---

## 1. Why "All Job Postings Show the Same / Irrelevant Results"

### Root Cause 1.1: Aggressive Skill Injection in Normalization
- In `src/services/jobs/normalizer.ts` (lines 68–73):
  ```typescript
  if (requiredSkills.length === 0) {
    if (title.toLowerCase().includes("react")) requiredSkills.push("React.js", "TypeScript");
    if (title.toLowerCase().includes("node") || title.toLowerCase().includes("backend")) requiredSkills.push("Node.js", "PostgreSQL");
    if (title.toLowerCase().includes("full") || title.toLowerCase().includes("fullstack")) requiredSkills.push("React.js", "Node.js", "TypeScript");
    if (requiredSkills.length === 0) requiredSkills.push("TypeScript", "React.js", "Node.js");
  }
  ```
- **The Problem:** If a scraped job doesn't have explicit skills listed (e.g., a "Data Annotation Specialist", "Python Script Writer", or "Support Engineer"), the normalizer **forces `TypeScript`, `React.js`, and `Node.js` into the job**.
- **Consequence:** Every job suddenly matches the user's React/Node profile with a high match score, making distinct jobs appear identical in tags and relevance breakdown.

### Root Cause 1.2: Default USA Country Fallback
- In `src/services/jobs/normalizer.ts` (line 36):
  ```typescript
  } else {
    country = "USA";
  }
  ```
- Any job that doesn't explicitly match "Bangladesh", "Germany", "UK", "Canada", or "India" gets classified as **"USA"**, even if it is in France, Singapore, or remote across Asia.

### Root Cause 1.3: Fabricated Salaries Presented as Real
- In `src/services/jobs/sources/remoteok.ts`:
  ```typescript
  salaryMin: item.salary_min ? Number(item.salary_min) : (seniority === "senior" ? 100000 : 70000),
  salaryMax: item.salary_max ? Number(item.salary_max) : (seniority === "senior" ? 160000 : 115000),
  ```
- Similar fabrications exist in `remotive.ts` and `arbeitnow.ts`.
- **Consequence:** Almost all cards show virtually the identical $70,000 – $115,000 or $100,000 – $160,000 salary tags, reinforcing the perception that "all jobs are the same".

### Root Cause 1.4: Snippet Truncation & Repetitive Fallback Text
- When DuckDuckGo returns search snippets, descriptions are truncated to 1500 chars, and if a snippet is short (< 30 chars), `python_scraper.py` falls back to:
  `f"Real job opening for {clean_title} at {company}. Direct application link available."`
- The AI prompt in `scorer.ts` truncates the description down to only **800 characters** (`job.description.slice(0, 800)`). The LLM does not have enough context to produce a unique or informative summary.

---

## 2. Why DuckDuckGo Scraping Fails & Why to Replace It

### Flaws in `python_scraper.py` + `ddgs`:
1. **Aggressive Anti-Bot Blocking:** DuckDuckGo rate-limits search requests after 5–10 queries from the same IP address. In `python_scraper.py`, 40–50 concurrent queries are fired via `ThreadPoolExecutor(max_workers=12)`. DuckDuckGo immediately drops or sends empty 202/403 responses.
2. **Subprocess Spawning Overhead:** In Node.js, `child_process.spawn("python", ...)` takes 15–40 seconds to spin up, query, and verify pages. If any page hangs, the 40-second timeout triggers, discarding results.
3. **Dynamic Single-Page Application (SPA) Blindness:** Many modern career boards (Greenhouse, Ashby, Lever, Workday) render job requirements via client-side JavaScript. Python's lightweight `urllib.request` cannot execute JS and only sees empty `<div id="root"></div>` tags.
4. **Hardcoded Date Bug:** `CURRENT_DATE = datetime(2026, 9, 2)` caused relative date parsing ("3 days ago", "1 week ago") to calculate incorrect dates. *(Fixed in recent patch)*.
5. **Cosmetic Scan Animation vs Reality:** The UI claimed to scan 150+ sites (GitLab, Stripe, Basecamp, etc.), but the actual scraper only executed static queries against DuckDuckGo.

### Better Free Solution:
Direct REST APIs and RSS feeds (Arbeitnow, Remotive, RemoteOK, Jobicy, The Muse, USAJobs, Adzuna) combined with dedicated ATS crawlers (Greenhouse public endpoints, Lever JSON feeds) or `JobSpy`. APIs return structured JSON in milliseconds without IP blocking or CAPTCHAs.

---

## 3. Why Local Ollama Struggles & Why Google AI Studio is Superior

| Metric | Local Ollama (llama3.1:8b / qwen2.5:7b) | Google AI Studio (Gemini 2.5/1.5 Flash) | Groq Cloud (Llama 3.3 70B / 3.1 8B) |
|---|---|---|---|
| **Cost** | Free (requires local GPU/RAM) | **100% Free Tier** (no credit card) | **100% Free Tier** (no credit card) |
| **Speed** | 10–25 tokens/sec (CPU/consumer GPU) | 150–250 tokens/sec (Google TPU) | **300–500 tokens/sec** (Groq LPU) |
| **Context Window** | 8K tokens (often clipped to 800 chars) | **1,000,000 tokens** (full JD read) | 128,000 tokens |
| **Summarization Quality** | Often misses nuances, repeats template | Exceptional, extracts exact requirements & salary | High, concise, structured |
| **System Load** | Fans spin, high RAM usage, battery drain | 0 local resources used | 0 local resources used |
| **Rate Limit** | Unlimited local | **1,500 requests/day** free | **14,400 requests/day** free |
| **Setup** | Must run `ollama serve` in background | Just an API key in `.env.local` | Just an API key in `.env.local` |

### The Verdict on AI:
Switch primary summarization and chat to **Google AI Studio (Gemini Flash)** with **Groq Cloud** as ultra-fast secondary fallback. Keep local Ollama as an offline optional fallback.

---

## 4. Full Audit of Codebase Files

| File | Status | Key Issues / Improvements |
|---|---|---|
| `src/app/api/jobs/discover/route.ts` | Needs Upgrade | Completely wipes stored jobs on discovery; should merge and retain saved bookmarks |
| `src/app/api/jobs/route.ts` | Cleaned | Needs multi-category filtering (MERN, ML, Python, Data Annotation, Internships) and 3d/7d date filters |
| `src/app/api/chat/route.ts` | Needs Upgrade | Connect to Gemini Flash API with Groq fallback instead of Ollama only |
| `src/services/ai/scorer.ts` | Needs Upgrade | Give Gemini/Groq the full job description (not sliced to 800 chars) |
| `src/services/ai/ollama.ts` | Cleaned | Now supports env vars `OLLAMA_BASE_URL` & `OLLAMA_MODEL` |
| `src/components/jobs/job-modal.tsx` | Fixed | Fixed React hooks violation; ready for AI Copilot enhancement |
| `src/lib/storage.ts` | Cleaned | Removed unused imports; needs atomic write safety or SQLite migration |
| `prisma/schema.prisma` | Unused | Full SQLite schema exists but is currently bypasssed by flat JSON files |
| `src/components/jobs/job-filters.tsx` | Needs Upgrade | Add presets for MERN Stack, Python/Backend, Machine Learning, Data Annotation, Internships, and 3d/7d date filters |

---

## Conclusion
The architecture is solid conceptually, but the execution suffered from DuckDuckGo throttling, local model resource constraints, and over-aggressive normalization. By implementing direct free APIs and Google AI Studio / Groq, JobRadar will become lightning fast, 100% reliable, and deeply personalized at zero cost.

