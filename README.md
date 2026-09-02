# ⚡ JobRadar — Autonomous AI Job Discovery & Matching Platform

JobRadar is an AI-powered personal job-hunting agent that continuously discovers real job opportunities from across the internet, normalizes them, detects duplicates, and uses local AI (**llama3.1:8b via Ollama**) to compute explainable match scores tailored specifically to your skills and preferences.

---

## 🌟 Core Flow & Features

### 1. 🛠️ Step 1 — "My Skills & Profile" (`/profile`)
- **First on the navigation bar**: The platform begins by capturing your personal skill matrix.
- Assign **confidence ratings from 1 to 10** for each skill (e.g. React.js 9/10, Next.js 8/10, Node.js 8/10, PostgreSQL 6/10).
- Set years of experience, target titles, preferred countries (including Bangladesh), and remote/hybrid work preference.
- **Instant Automatic Rescoring**: Updating skills automatically triggers 6-factor AI recalculation across all discovered jobs.

### 2. 🌐 Step 2 — "Job Sources & Sites" (`/sources`)
- Manage and customize which job boards, talent networks, and company career portals are searched.
- Built-in supported platforms:
  - **LinkedIn** (`linkedin.com/jobs`)
  - **Turing** (`turing.com`)
  - **Micro1** (`micro1.ai`)
  - **Next Ventures** (`next-ventures.com`)
  - **RemoteOK** (`remoteok.com`)
  - **Wellfound** (`wellfound.com`)
  - **Indeed** (`indeed.com`)
  - **Greenhouse, Lever, Ashby, Workable ATS portals**
  - **Arbeitnow & Jobicy**
- **Add Custom Target Portals**: Add any company career domain (e.g. `next-ventures.com`, `careers.google.com`, `jobs.netflix.com`).
- Toggle switches to enable/disable any source at any time.

### 3. 🔍 Step 3 — "Discover Jobs" (`/discover`)
- **100% Real Live Web Discovery**: Uses DuckDuckGo search + direct ATS crawler to fetch active, live job openings.
- **Multi-Step Animated Loading**: Visual indicator during live crawl (*Scanning sites → Extracting skills with llama3.1:8b → Ranking match scores*).
- **Bangladesh-First Country Filter**:
  - `🇧🇩 Bangladesh` is the primary default location filter, followed by `🌍 Worldwide / Remote`, `🇺🇸 USA`, `🇬🇧 UK`, `🇩🇪 Germany`, `🇨🇦 Canada`, and `🌐 All Locations`.
- **Secondary Filters**:
  - Work Arrangement (`Remote`, `Hybrid`, `On-site`)
  - Seniority Level (`Junior`, `Mid`, `Senior`)
  - Minimum AI Match Score (`70%+`, `80%+`, `90%+`)
  - Date Posted (`24h`, `7d`, `30d`, `All`)
  - Sorting (`Best AI Match`, `Newest First`, `Highest Salary`).

### 4. 🔗 Step 4 — Direct Job Post Page ("Apply on Original Site")
- The "Apply on Original Job Post Page" button links directly to the **specific job posting page** (e.g. `boards.greenhouse.io/company/jobs/12345` or `linkedin.com/jobs/view/12345` or `remoteok.com/remote-jobs/12345`), never just a homepage.
- Read full requirements and submit applications directly.

### 5. 📋 Step 5 — Applications Kanban Pipeline (`/applications`)
- Full application tracking across:
  - `Saved Roles` → `Targeting` → `Applied` → `Interviewing` → `Offers` → `Archived`.
- One-click stage transitions and recruiter follow-up notes.

---

## 🚀 Quick Start Guide

### 1. Ensure Ollama is running
```bash
ollama run llama3.1:8b
```

### 2. Start JobRadar Next.js App
```bash
npm run dev
```
Open your browser at [http://localhost:3000](http://localhost:3000).
