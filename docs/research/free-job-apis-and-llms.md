# 🌐 100% Free Job APIs & Free AI/LLM Research Guide (2024–2026)

> **Purpose:** Comprehensive technical research on completely free job search APIs, ATS direct endpoints, and free cloud AI/LLM models for JobRadar.  
> **Rule:** Every solution documented here requires **$0.00** — zero subscription, zero hidden fees, zero credit card requirement.

---

## Part 1: Top Free Job Search APIs

### Tier 1: Zero Key Needed (Open Endpoints)

| Provider | Endpoint | Rate Limits | Coverage & Features | Best Use Case |
|---|---|---|---|---|
| **Arbeitnow** | `https://www.arbeitnow.com/api/job-board-api` | **Unlimited** fair use | Global Remote + Europe; real tech jobs from Lever, Greenhouse, Workable; tags, visa sponsorship indicator | International remote & European tech roles |
| **RemoteOK** | `https://remoteok.com/api` | **Unlimited** (skip 1st legal disclaimer item) | Dedicated remote jobs; tags, location limits, salary ranges when disclosed | Developer, design, product, support |
| **Jobicy** | `https://jobicy.com/api/v2/remote-jobs?count=50&tag=dev` | **Unlimited**; query by `tag` (e.g. `react`, `python`, `dev`), `geo` (`usa`, `europe`, `anywhere`) | High-quality curated remote developer jobs with direct apply URLs | Specific tech stack filtering (React, Python, Node) |
| **Remotive** | `https://remotive.com/api/remote-jobs?category=software-dev&limit=50` | **Unlimited** | Remote software development, DevOps, QA, Product; tags & candidate geographic eligibility | Remote software engineer positions |
| **Himalayas (RSS/Feed)** | `https://himalayas.app/jobs/rss` | Open RSS | Modern remote jobs board with rich descriptions and company profiles | Remote startup opportunities |

---

### Tier 2: Free API Key Required (Generous Free Quotas)

| Provider | Authentication | Free Tier Quota | Coverage & Data Quality | Endpoint / Docs |
|---|---|---|---|---|
| **The Muse** | Free API Key on signup (or keyless with 500 req/hr) | **3,600 requests / hour** | High quality US & global corporate and startup roles; full company profiles, detailed job requirements | `https://www.themuse.com/api/public/jobs?page=1` |
| **Adzuna** | Free `app_id` + `app_key` | **250 requests / day (~2,500/month)** | Massive multi-country aggregator (US, UK, Germany, Canada, India, Australia, etc.); raw jobs, salary percentiles | `https://api.adzuna.com/v1/api/jobs/{country}/search/1` |
| **USAJobs** | Free dev key via email (`Authorization-Key` header) | **10,000 rows/query, 500/page**; essentially unlimited | Official US Federal Government jobs across IT, data analysis, cybersecurity, admin | `https://developer.usajobs.gov/API-Reference` |
| **Careerjet** | Free publisher account (HTTP Basic Auth) | **1,000 requests / hour** | Global localized searches including Bangladesh (`careerjet.com.bd`), India, US, UK | `https://www.careerjet.com/partners/api/` |
| **JSearch (RapidAPI)** | RapidAPI Free Account | **200 requests / month** | Scrapes Google for Jobs (aggregating LinkedIn, Indeed, Glassdoor, ZipRecruiter) in real-time with 40+ structured fields | Best quality but limited to 200 calls/mo (great for weekly deep syncs) |

---

### Tier 3: Direct ATS Public Feeds (100% Free & Never Blocked)

Most tech companies use modern Applicant Tracking Systems (ATS) whose public board APIs are accessible directly with **no API keys, no bot blocks, and zero CAPTCHAs**:

1. **Greenhouse Public Boards:**
   - URL: `https://boards-api.greenhouse.io/v1/boards/{company_token}/jobs`
   - Example: GitLab, Figma, Stripe, Supabase all publish their active jobs here in clean JSON.
2. **Lever Public Feed:**
   - URL: `https://api.lever.co/v0/postings/{company_name}?mode=json`
   - Returns full job text, categories, requirements, and direct apply link.
3. **Ashby HQ Public Feed:**
   - URL: `https://jobs.ashbyhq.com/api/non-user-graphql`
   - Used by top AI startups (Perplexity, Mistral, Runway, Cursor).
4. **Workable Public Widget API:**
   - URL: `https://apply.workable.com/api/v1/widget/accounts/{company}`

---

### Tier 4: Python-JobSpy (The Open-Source Secret Weapon)

- **Library:** `jobspy` (`pip install python-jobspy`)
- **Maintained By:** Open-source developer community (MIT License).
- **Capabilities:**
  - Scrapes **LinkedIn, Indeed, Glassdoor, ZipRecruiter, and Google Jobs** simultaneously.
  - Automatically handles rotating headers, proxies (optional), and extraction.
  - Exports cleanly to Pandas DataFrame or JSON.
  - Can be called directly from Next.js via child process or a standalone lightweight Python background worker.

---

## Part 2: Top Free AI/LLM APIs for Summarization & Copilot

The user's local Ollama setup can be completely replaced or supplemented by free cloud LLMs that provide **10x higher quality summaries, instant speeds (300+ tokens/sec), and 1M+ token context windows**.

### 1. 🥇 Google AI Studio (Gemini 2.5 / 1.5 Flash) — BEST OVERALL

- **Signup:** [aistudio.google.com](https://aistudio.google.com) (Log in with Google Account, click "Get API Key")
- **Credit Card Required?** **NO.** 100% free forever for personal projects.
- **Key Models:**
  - `gemini-1.5-flash` / `gemini-2.5-flash`
- **Free Tier Rate Limits:**
  - **15 Requests Per Minute (RPM)**
  - **1,500 Requests Per Day (RPD)**
  - **1,000,000 Tokens Per Minute (TPM)**
- **Context Window:** **1,000,000 tokens** (Can read entire 20-page job postings, candidate resume, and company handbook simultaneously!)
- **Why it fits JobRadar:**
  - 1,500 daily requests is more than enough for a personal job search portal (e.g. searching 50 jobs and summarizing 20 costs < 20 calls).
  - Unmatched reasoning on candidate-job skill gap analysis.

---

### 2. 🥈 Groq Cloud (LPU Inference Engine) — FASTEST FREE AI

- **Signup:** [console.groq.com](https://console.groq.com)
- **Credit Card Required?** **NO.** Free tier is instant upon email verification.
- **Key Models:**
  - `llama-3.3-70b-versatile` (Exceptional quality, competitive with GPT-4)
  - `llama-3.1-8b-instant` (Ultra-low latency)
  - `deepseek-r1-distill-llama-70b` (Deep analytical reasoning)
- **Free Tier Rate Limits (Llama 3.1 8B):**
  - **30 Requests Per Minute (RPM)**
  - **14,400 Requests Per Day (RPD)** (10 calls per minute all day long!)
- **Speed:** **350 – 500 tokens / second** (Instant responses in the chat modal).
- **Why it fits JobRadar:**
  - Perfect for the interactive AI Job Copilot modal (cover letter generation, interview prep questions, instant chat) with zero waiting.

---

### 3. 🥉 OpenRouter (`:free` Models) — PERFECT FAILOVER

- **Signup:** [openrouter.ai](https://openrouter.ai)
- **Credit Card Required?** **NO.**
- **Key Models:**
  - `google/gemma-2-9b-it:free`
  - `meta-llama/llama-3.3-70b-instruct:free`
  - `openrouter/free` (Auto-routes to whichever top free model currently has capacity)
- **Why it fits JobRadar:**
  - Acts as a 3rd-tier safety net. If Google AI Studio hits a rate limit and Groq is experiencing maintenance, OpenRouter ensures the job summary always succeeds.

---

### 4. Mistral AI (La Plateforme)

- **Signup:** [console.mistral.ai](https://console.mistral.ai)
- **Free Tier:** Access to `mistral-small` and `codestral` for coding-specific tasks.
- **Rate Limit:** 1 request / second.

---

## Part 3: Architecture Blueprint — Free JobRadar AI Pipeline

```mermaid
flowchart TD
    User["User Trigger: Search Jobs / Skills"] --> Orchestrator["Next.js Aggregator (fetcher.ts)"]

    subgraph FreeJobAPIs["100% Free Job Data Stream"]
        A["Arbeitnow (No Key)"]
        B["RemoteOK (No Key)"]
        C["Jobicy (No Key - Dev/Tags)"]
        D["Remotive (No Key - Tech)"]
        E["The Muse (Free Key - US/Global)"]
        F["USAJobs / Adzuna (Free Keys)"]
        G["Greenhouse & Lever Direct ATS Feeds"]
    end

    Orchestrator --> FreeJobAPIs
    FreeJobAPIs --> Dedup["Deduplicator & Direct URL Normalizer"]
    
    subgraph FreeAIEngine["Zero-Cost Intelligent AI Engine"]
        Dedup --> Decision{"API Key Configured?"}
        Decision -- "GEMINI_API_KEY Set" --> Gemini["Google AI Studio (Gemini 2.5/1.5 Flash)<br/>1,500 Req/Day • 1M Context"]
        Decision -- "GROQ_API_KEY Set" --> Groq["Groq Cloud (Llama 3.3 70B / 3.1 8B)<br/>14,400 Req/Day • 500 tok/sec"]
        Decision -- "No Cloud Key" --> Ollama["Local Ollama Fallback<br/>(qwen2.5 / llama3.1)"]
    end

    Gemini --> UI["JobRadar Feed with Instant Summaries & Match Score"]
    Groq --> UI
    Ollama --> UI
```

---

## Part 4: How to Configure Free Keys in `.env.local`

To enable this zero-cost engine, add these lines to `d:\CODES\PERSONAL PROJECTS\JobRadar\.env.local`:

```env
# 1. Free Google AI Studio API Key (Get at: https://aistudio.google.com)
GEMINI_API_KEY="AIzaSy..."

# 2. Free Groq Cloud API Key (Get at: https://console.groq.com)
GROQ_API_KEY="gsk_..."

# 3. Optional Free Job Source API Keys
THE_MUSE_API_KEY=""
ADZUNA_APP_ID=""
ADZUNA_APP_KEY=""

# 4. Local Ollama (Optional offline fallback)
OLLAMA_BASE_URL="http://localhost:11434"
OLLAMA_MODEL="qwen2.5:7b-instruct-q4_k_m"

PORT=3000
```

