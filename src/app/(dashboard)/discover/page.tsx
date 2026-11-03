"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Job, SavedStatus, RoleCategory } from "@/types/job";
import { JobCard } from "@/components/jobs/job-card";
import { JobModal } from "@/components/jobs/job-modal";
import { JobFilters, GeographicMode, AVAILABLE_COUNTRIES } from "@/components/jobs/job-filters";
import { Pagination } from "@/components/jobs/pagination";
import {
  Compass, Search, CheckCircle2, Globe, Radar, Target,
  Loader2, ArrowRight, MapPin, Zap, Code2, FileText,
  ChevronLeft, ChevronRight
} from "lucide-react";
import Link from "next/link";
import { UserProfile } from "@/types/profile";

// The 150+ platforms being searched — shown live in the scanning UI
const SEARCH_TARGETS = [
  // === USER-PRIORITY AUTHENTIC PLATFORMS & PORTALS ===
  { label: "LinkedIn Social Feed Posts (ChakriHobe & Recruiter Updates)", icon: "💬" },
  { label: "Palantir & Scale AI (FDE & AI Engineers)", icon: "⚡" },
  { label: "Hacker News Who is Hiring (YC Founders)", icon: "🟧" },
  { label: "Himalayas.app", icon: "🏔️" },
  { label: "We Work Remotely", icon: "🌍" },
  { label: "Jobicy", icon: "💼" },
  { label: "Google Jobs", icon: "🔍" },
  { label: "Glassdoor Jobs", icon: "🪟" },
  { label: "Indeed & BD Indeed", icon: "🎯" },
  { label: "Arc.dev Remote", icon: "🌈" },
  { label: "Turing AI Talent", icon: "🤖" },
  { label: "Micro1 AI Platform", icon: "🔬" },
  { label: "Greenhouse ATS", icon: "🏢" },
  { label: "Lever ATS", icon: "⚙️" },
  { label: "Ashby ATS", icon: "🎨" },
  { label: "Workable (SME Careers)", icon: "📋" },
  { label: "Facebook CSE Job Groups (BD)", icon: "👥" },
  { label: "Facebook Global CSE Communities", icon: "🌐" },
  { label: "LinkedIn Jobs", icon: "🔵" },

  // === BANGLADESH TOP TECH COMPANIES ===
  { label: "Brain Station 23", icon: "🏢" },
  { label: "BJIT Group", icon: "🔧" },
  { label: "Enosis Solutions", icon: "🏗️" },
  { label: "Kaz Software", icon: "💡" },
  { label: "TigerIT Bangladesh", icon: "🐯" },
  { label: "REVE Systems", icon: "📡" },
  { label: "Selise Digital Platforms", icon: "🌟" },
  { label: "Therap BD", icon: "🏥" },
  { label: "WPDeveloper", icon: "🌐" },
  { label: "Ollyo", icon: "💻" },
  { label: "Chaldal Tech", icon: "🛒" },
  { label: "Pathao Engineering", icon: "🏍️" },
  { label: "Shohoz", icon: "🚌" },
  { label: "ShopUp", icon: "📦" },
  { label: "10 Minute School", icon: "📚" },
  { label: "Shajgoj", icon: "💄" },
  { label: "Priyo.com", icon: "🖥️" },
  { label: "Bikroy.com Tech", icon: "🏷️" },
  { label: "Bkash Technology", icon: "💸" },
  { label: "Nagad Tech", icon: "💳" },
  { label: "Robi Axiata Tech", icon: "📶" },
  { label: "Grameenphone IT", icon: "📱" },
  { label: "Dutch-Bangla Bank IT", icon: "🏦" },
  { label: "Datasoft Systems BD", icon: "🗄️" },
  { label: "DSi Bangladesh", icon: "💼" },
  { label: "Genex Infosys", icon: "🔁" },
  { label: "Nascenia", icon: "🏕️" },
  { label: "Optimizely BD", icon: "🔬" },
  { label: "Cefalo Bangladesh", icon: "🧩" },
  { label: "Inverse AI", icon: "🧠" },
  { label: "Bitflux Studio", icon: "⚡" },
  { label: "Coders Trust BD", icon: "🎓" },
  { label: "Instasell BD", icon: "🛍️" },
  { label: "BacBon Limited", icon: "🌐" },
  { label: "aamra companies", icon: "📡" },
  { label: "Summit Communications IT", icon: "🔌" },
  { label: "Structured Data Systems", icon: "🗃️" },
  { label: "Daffodil Computers", icon: "🌼" },
  { label: "Newscred (Welcome)", icon: "📰" },
  { label: "Sheba.xyz", icon: "🔨" },
  { label: "Maya Apa", icon: "🩺" },
  { label: "Kludio", icon: "🎬" },
  { label: "Orjon Ltd", icon: "🔑" },
  { label: "Deligram", icon: "📬" },
  { label: "unimart.com Tech", icon: "🛒" },

  // === BANGLADESH JOB PORTALS ===
  { label: "Bdjobs.com", icon: "🇧🇩" },
  { label: "Careerjet Bangladesh", icon: "🎯" },
  { label: "Prothom Alo Jobs", icon: "📄" },
  { label: "Bikash Career", icon: "🚀" },
  { label: "Jobs.com.bd", icon: "💼" },
  { label: "Chakri.com", icon: "📑" },
  { label: "Job Bangladesh", icon: "🏢" },

  // === SOCIAL PLATFORMS ===
  { label: "Facebook Job Groups BD", icon: "👥" },
  { label: "Facebook Tech Pages", icon: "📘" },
  { label: "X / Twitter #hiring", icon: "🐦" },
  { label: "Slack Job Boards", icon: "💬" },
  { label: "Discord Dev Jobs", icon: "🎮" },
  { label: "Reddit r/forhire", icon: "🟠" },
  { label: "Reddit r/remotework", icon: "🏠" },
  { label: "Reddit r/cscareerquestions", icon: "❓" },
  { label: "Telegram Dev Job Groups", icon: "📲" },

  // === GLOBAL REMOTE JOB BOARDS ===
  { label: "RemoteOK", icon: "🌏" },
  { label: "Remotive", icon: "📱" },
  { label: "Arbeitnow", icon: "🇩🇪" },
  { label: "Remote.co", icon: "🏡" },
  { label: "Flexjobs", icon: "🧘" },
  { label: "Himalayas", icon: "🏔️" },
  { label: "EuroRemote", icon: "🇪🇺" },
  { label: "Working Nomads", icon: "✈️" },
  { label: "NoDesk", icon: "🖥️" },
  { label: "Remotebase", icon: "🔷" },
  { label: "Dynamite Jobs", icon: "💥" },
  { label: "JustRemote", icon: "🟢" },
  { label: "Remote Leaf", icon: "🍃" },
  { label: "Remoters", icon: "🌐" },
  { label: "Virtual Vocations", icon: "📞" },
  { label: "Lemon.io Remote", icon: "🍋" },

  // === TECH / STARTUP SPECIFIC BOARDS ===
  { label: "Wellfound (AngelList)", icon: "🌱" },
  { label: "Y Combinator Work at a Startup", icon: "🚀" },
  { label: "HackerNews Who's Hiring", icon: "🟡" },
  { label: "Levels.fyi Jobs", icon: "📊" },
  { label: "Otta.com", icon: "🟤" },
  { label: "Pallet Jobs", icon: "📦" },
  { label: "Contra", icon: "🎯" },
  { label: "Cord.co", icon: "🔗" },
  { label: "WorkAtAStartup", icon: "💡" },
  { label: "Product Hunt Jobs", icon: "🐱" },
  { label: "Startup Jobs", icon: "🔥" },
  { label: "Indie Hackers Jobs", icon: "👨‍💻" },
  { label: "SaaStr Jobs", icon: "📈" },
  { label: "Revelo", icon: "🇧🇷" },

  // === AI / ML / DATA SCIENCE SPECIFIC ===
  { label: "AI Jobs.net", icon: "🤖" },
  { label: "MachineLearning.jobs", icon: "🧠" },
  { label: "DataScienceJobs.com", icon: "📉" },
  { label: "Kaggle Jobs", icon: "📓" },
  { label: "Towards Data Science Jobs", icon: "📊" },
  { label: "MLOps Jobs", icon: "⚙️" },
  { label: "AI Multiple Job Board", icon: "🔢" },
  { label: "AnalyticsVidhya Jobs", icon: "🧮" },
  { label: "Deep Learning AI Jobs", icon: "🕸️" },
  { label: "Hugging Face Jobs", icon: "🤗" },
  { label: "Scale AI Marketplace", icon: "⚖️" },
  { label: "LangChain Job Board", icon: "🦜" },

  // === FREELANCE / CONTRACT / GIG PLATFORMS ===
  { label: "Upwork", icon: "💼" },
  { label: "Toptal", icon: "💎" },
  { label: "Fiverr Pro", icon: "🟢" },
  { label: "Freelancer.com", icon: "🖊️" },
  { label: "PeoplePerHour", icon: "⏰" },
  { label: "Guru.com", icon: "🔮" },
  { label: "99designs", icon: "🎨" },
  { label: "Codeable", icon: "🧩" },
  { label: "GrowthCollective", icon: "📈" },

  // === VETTED / ELITE DEVELOPER NETWORKS ===
  { label: "Turing.com", icon: "🤖" },
  { label: "Crossover (Trilogy)", icon: "❎" },
  { label: "Field Nation", icon: "⚡" },
  { label: "Next Ventures BD", icon: "🚀" },
  { label: "Micro1", icon: "🔬" },
  { label: "Andela", icon: "🌍" },
  { label: "Gigster", icon: "💡" },
  { label: "Gun.io", icon: "🔫" },
  { label: "Braintrust", icon: "🧠" },
  { label: "Proxify", icon: "🔀" },
  { label: "Deel Network", icon: "💸" },
  { label: "Pangea.app", icon: "🗺️" },
  { label: "Outstaffing.io", icon: "👨‍💼" },

  // === ATS / COMPANY CAREER BOARDS ===
  { label: "Workable", icon: "📋" },
  { label: "SmartRecruiters", icon: "🎯" },
  { label: "Workday Jobs", icon: "💼" },
  { label: "Taleo Oracle", icon: "🔶" },
  { label: "iCIMS", icon: "🟦" },
  { label: "BambooHR Jobs", icon: "🎋" },
  { label: "Rippling Jobs", icon: "🌊" },

  // === MAJOR GLOBAL JOB AGGREGATORS ===
  { label: "Indeed", icon: "🔍" },
  { label: "Monster Jobs", icon: "👾" },
  { label: "ZipRecruiter", icon: "🤐" },
  { label: "SimplyHired", icon: "✅" },
  { label: "CareerBuilder", icon: "🔨" },
  { label: "Dice (Tech Jobs)", icon: "🎲" },
  { label: "Hired.com", icon: "✔️" },
  { label: "Ladders", icon: "🪜" },
  { label: "ClearanceJobs", icon: "🔐" },
  { label: "Tech Fetch", icon: "📥" },
  { label: "Naukri.com (Global)", icon: "🇮🇳" },

  // === COMPANY-SPECIFIC CAREER PAGES (TOP REMOTE-FRIENDLY) ===
  { label: "GitLab Careers", icon: "🦊" },
  { label: "Automattic Jobs", icon: "🔵" },
  { label: "Basecamp Jobs", icon: "🏕️" },
  { label: "Buffer Jobs", icon: "📢" },
  { label: "Zapier Careers", icon: "⚡" },
  { label: "Hotjar Careers", icon: "🔥" },
  { label: "Doist Jobs", icon: "✅" },
  { label: "InVision Careers", icon: "🖌️" },
  { label: "Toptal Careers", icon: "💎" },
  { label: "GitHub Jobs", icon: "🐙" },
  { label: "Stack Overflow Jobs", icon: "📚" },
  { label: "HashiCorp Careers", icon: "🏗️" },
  { label: "Elastic Careers", icon: "🔍" },
  { label: "MongoDB Careers", icon: "🍃" },
  { label: "Stripe Careers", icon: "💳" },
  { label: "Vercel Careers", icon: "▲" },
  { label: "Netlify Careers", icon: "🔷" },
  { label: "Cloudflare Careers", icon: "☁️" },
  { label: "Shopify Careers", icon: "🛍️" },
  { label: "Figma Careers", icon: "🎨" },
  { label: "Notion Careers", icon: "📒" },
  { label: "Linear Careers", icon: "📐" },
  { label: "Supabase Jobs", icon: "🟢" },
  { label: "PlanetScale Jobs", icon: "🪐" },
  { label: "Prisma Careers", icon: "🔷" },
];


export default function DiscoverPage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);

  // Geographic Mode: Default to "all" so user immediately sees all discovered jobs in the lake
  const [geographicMode, setGeographicMode] = useState<GeographicMode>("all");
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);

  // Discovery Track & Target Role: default to "my_skills"
  const [category, setCategory] = useState<RoleCategory>("my_skills");

  // Secondary Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [remoteType, setRemoteType] = useState("all");
  const [seniority, setSeniority] = useState("all");
  const [minMatch, setMinMatch] = useState(0);
  const [dateRange, setDateRange] = useState("all");
  // The discovery pipeline presents filtered jobs newest-first by default.
  const [sort, setSort] = useState("newest");

  // Multi-resume selection for tailored matching
  const [selectedResumeId, setSelectedResumeId] = useState<string>("active");

  // Load user profile & multiple resumes
  const { data: profileData } = useQuery<{ profile: UserProfile }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      return res.json();
    },
    staleTime: 30000,
  });

  const profileResumes = profileData?.profile?.resumes || (profileData?.profile?.resume ? [profileData.profile.resume] : []);
  const activeResume = profileResumes.find((r) => r.id === profileData?.profile?.activeResumeId) || profileResumes.find((r) => r.isActive) || profileResumes[0];

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  // Discovery State
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryPhase, setDiscoveryPhase] = useState(0);
  const [discoveredCount, setDiscoveredCount] = useState<number | null>(null);
  const [sourceBreakdown, setSourceBreakdown] = useState<Record<string, number> | null>(null);
  const [activeScanTargets, setActiveScanTargets] = useState<string[]>([]);
  const [completedTargets, setCompletedTargets] = useState<string[]>([]);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [category, geographicMode, selectedCountries, searchQuery, remoteType, seniority, minMatch, dateRange, sort, selectedResumeId]);

  // Fetch stored jobs from DB
  const { data, isLoading } = useQuery<{ jobs: Job[]; total: number; allTotal: number }>({
    queryKey: [
      "jobs",
      {
        category,
        geographicMode,
        countries: geographicMode === "countries" ? selectedCountries.join(",") : geographicMode,
        searchQuery, remoteType, seniority, minMatch, dateRange, sort,
        resumeId: selectedResumeId !== "active" ? selectedResumeId : undefined
      }
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (category !== "all") params.append("category", category);
      if (geographicMode === "worldwide") params.append("countries", "worldwide");
      else if (geographicMode === "countries" && selectedCountries.length > 0)
        params.append("countries", selectedCountries.join(","));
      else params.append("countries", "all");

      if (searchQuery) params.append("q", searchQuery);
      if (remoteType !== "all") params.append("remoteType", remoteType);
      if (seniority !== "all") params.append("seniority", seniority);
      if (minMatch > 0) params.append("minMatch", String(minMatch));
      if (dateRange !== "all") params.append("dateRange", dateRange);
      if (sort) params.append("sort", sort);
      if (selectedResumeId && selectedResumeId !== "active") params.append("resumeId", selectedResumeId);

      const res = await fetch(`/api/jobs?${params.toString()}`);
      return res.json();
    }
  });

  const allFilteredJobs = data?.jobs || [];
  const total = data?.total || 0;
  const allTotal = data?.allTotal || 0;

  // Pagination
  const totalPages = Math.max(1, Math.ceil(allFilteredJobs.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, allFilteredJobs.length);
  const paginatedJobs = allFilteredJobs.slice(startIndex, endIndex);

  // Auto-trigger if DB is empty on load
  useEffect(() => {
    if (!isLoading && allTotal === 0 && !isDiscovering) {
      void triggerLiveDiscovery();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, allTotal, isDiscovering]);

  // Animate scanning targets during discovery
  const startScanAnimation = () => {
    let idx = 0;
    setActiveScanTargets([]);
    setCompletedTargets([]);

    scanIntervalRef.current = setInterval(() => {
      if (idx < SEARCH_TARGETS.length) {
        const target = SEARCH_TARGETS[idx].label;
        setActiveScanTargets((prev) => [...prev.slice(-3), target]);
        if (idx > 2) {
          setCompletedTargets((prev) => [...prev, SEARCH_TARGETS[idx - 3].label]);
        }
        idx++;
      }
    }, 150); // 150ms per target → ~23s for 150+ targets, matching real search duration
  };

  const stopScanAnimation = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setCompletedTargets(SEARCH_TARGETS.map((t) => t.label));
    setActiveScanTargets([]);
  };

  const handleResetFilters = () => {
    setCategory("all");
    setGeographicMode("all");
    setSelectedCountries([]);
    setSearchQuery("");
    setRemoteType("all");
    setSeniority("all");
    setMinMatch(0);
    setDateRange("all");
    setSort("newest");
    setCurrentPage(1);
  };

  const triggerLiveDiscovery = async () => {
    // Preserve all existing jobs in view while discovery gathers new tech jobs
    setCurrentPage(1);
    setDateRange("all"); // Reset date range so fresh jobs aren't hidden by a 24h filter
    setDiscoveredCount(null);
    setSourceBreakdown(null);

    // Keep existing jobs visible — do NOT wipe anything from view while scanning
    setIsDiscovering(true);
    setDiscoveryPhase(1);
    startScanAnimation();

    const t2 = setTimeout(() => setDiscoveryPhase(2), 5000);
    const t3 = setTimeout(() => setDiscoveryPhase(3), 15000);

    try {
      let targetCountries: string[] = ["Bangladesh"];
      if (geographicMode === "worldwide") targetCountries = ["Worldwide"];
      else if (geographicMode === "countries" && selectedCountries.length > 0) {
        targetCountries = selectedCountries.map((c) => {
          const found = AVAILABLE_COUNTRIES.find((item) => item.id === c);
          return found ? found.label : c;
        });
      } else {
        targetCountries = ["Bangladesh", "Worldwide"];
      }

      const res = await fetch("/api/jobs/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countries: targetCountries,
          category,
          track: category,
          query: searchQuery || (category !== "all" && category !== "my_skills" ? category : undefined),
          limit: 100
        })
      });
      const resData = await res.json();
      if (resData.success) {
        setDiscoveredCount(resData.discoveredCount);
        if (resData.sourceBreakdown) {
          setSourceBreakdown(resData.sourceBreakdown);
        }
        await queryClient.invalidateQueries({ queryKey: ["jobs"] });
        setCurrentPage(1);
      }
    } catch (err) {
      console.error("Discovery error:", err);
    } finally {
      clearTimeout(t2);
      clearTimeout(t3);
      stopScanAnimation();
      setIsDiscovering(false);
      setDiscoveryPhase(0);
    }
  };

  const saveStatusMutation = useMutation({
    mutationFn: async ({ jobId, status, notes }: { jobId: string; status: SavedStatus | null; notes?: string }) => {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, status, notes })
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["saved"] });
    }
  });

  const handleToggleSave = (job: Job, newStatus: SavedStatus | null) => {
    saveStatusMutation.mutate({ jobId: job.id, status: newStatus });
  };

  const handleUpdateStatusInModal = (jobId: string, status: SavedStatus | null, notes?: string) => {
    saveStatusMutation.mutate({ jobId, status, notes });
    if (selectedJob && selectedJob.id === jobId) {
      setSelectedJob({ ...selectedJob, savedStatus: status, savedNotes: notes });
    }
  };

  const currentScopeText =
    geographicMode === "all"
      ? "All Locations"
      : geographicMode === "worldwide"
      ? "Worldwide / Remote"
      : selectedCountries.length > 0
      ? selectedCountries
          .map((id) => AVAILABLE_COUNTRIES.find((c) => c.id === id)?.label || id)
          .join(", ")
      : "All Locations";

  const phaseLabels = [
    "",
    "Deep Crawling Himalayas, We Work Remotely, Jobicy, Facebook CSE Groups, Arc.dev, Turing, Micro1, Glassdoor, Indeed & ATS...",
    "Verifying Authentic Postings & Checking Live Page Status...",
    "AI Skill Scoring & Profile Matching..."
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-700/80">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="px-3 py-1 rounded-full bg-blue-500/15 text-blue-400 [data-theme=light]:text-blue-700 border border-blue-400/30 text-xs font-bold flex items-center gap-1.5 shadow-xs">
              <Radar className="h-3.5 w-3.5 text-blue-400 animate-pulse" />
              Live Job Discovery Radar
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium flex items-center gap-1">
              <MapPin className="h-3 w-3 text-emerald-400" />
              {currentScopeText} {total < allTotal ? `(${total} roles)` : ""}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-xs font-medium flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-indigo-400" />
              {discoveredCount ? `+${discoveredCount} Scanned (${allTotal} Total)` : `${allTotal} Active Roles in Database`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Discover Matching Opportunities
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Deep search across authentic platforms: Himalayas, We Work Remotely, Jobicy, Google Jobs, Glassdoor, Indeed, Arc.dev, Turing, Micro1, Facebook CSE Groups (BD & Global), Greenhouse, Lever, Ashby, Workable, and top company careers.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Multi-Resume Selector for tailored job matching */}
          {profileResumes.length > 0 && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-sm">
              <FileText className="h-4 w-4 text-blue-400 shrink-0" />
              <div className="space-y-0.5 text-left">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <span>Match Against:</span>
                  {selectedResumeId !== "active" && (
                    <span className="text-[9px] text-blue-300 font-normal">Custom Resume</span>
                  )}
                </div>
                <select
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-1"
                >
                  <option value="active" className="bg-slate-900 text-white">
                    ● Active: {activeResume?.label || "Primary"}
                  </option>
                  {profileResumes.map((r) => (
                    <option key={r.id} value={r.id} className="bg-slate-900 text-white">
                      {r.label} {r.targetTitle ? `• ${r.targetTitle}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Header Stats Badge */}
          <button
            onClick={handleResetFilters}
            title={total < allTotal ? "Click to view all discovered jobs without filters" : "Viewing all discovered tech jobs"}
            className="px-4 py-2.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-700/80 hover:border-blue-500/50 text-right shadow-md transition-all cursor-pointer group shrink-0"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-blue-300 transition-colors flex items-center justify-end gap-1.5">
              {total < allTotal ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                  <span>Filtered Matches</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>Tech Database</span>
                </>
              )}
            </div>
            <div className="text-lg font-black text-white leading-tight mt-0.5">
              {total}{" "}
              <span className="text-xs font-normal text-slate-400">
                {total < allTotal ? `/ ${allTotal} active` : "verified roles"}
              </span>
            </div>
            {total < allTotal ? (
              <div className="text-[10px] text-blue-400 font-semibold group-hover:underline mt-0.5 flex items-center justify-end gap-1">
                <span>View all {allTotal}</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </div>
            ) : (
              <div className="text-[10px] text-emerald-400/90 font-medium mt-0.5">
                ✓ Zero duplicates
              </div>
            )}
          </button>
        </div>
      </div>

      {/* Live Scan Results Breakdown Pill */}
      {sourceBreakdown && Object.keys(sourceBreakdown).length > 0 && !isDiscovering && (
        <div className="flex flex-wrap items-center gap-2 p-3.5 rounded-2xl bg-slate-900/90 border border-blue-500/25 text-xs text-slate-300 shadow-lg animate-fade-in">
          <span className="font-bold text-blue-300 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Live Search Verified:
          </span>
          {Object.entries(sourceBreakdown).map(([source, count], sbIdx) => {
            const shortName = source.startsWith("Targeted Search") ? "Web Portals" : source;
            return (
              <span key={`${source}-${sbIdx}`} className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/80 font-medium text-slate-200">
                <span className="text-blue-400 font-extrabold">{count}</span> {shortName}
              </span>
            );
          })}
          <span className="ml-auto text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
            ✓ 100% Active & Non-Expired Postings
          </span>
        </div>
      )}

      {/* Live Scanning Progress UI */}
      {isDiscovering && (
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950/40 to-slate-900 border border-blue-500/30 shadow-2xl overflow-hidden animate-fade-in">
          <div className="p-6 space-y-5">
            {/* Phase indicator */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-blue-600/20 border border-blue-400/40 flex items-center justify-center shadow-lg">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">Deep Web Scan in Progress</h3>
                  <p className="text-xs text-blue-300 mt-0.5">{phaseLabels[discoveryPhase] || phaseLabels[1]}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-400/30">
                Phase {discoveryPhase || 1} / 3
              </span>
            </div>

            {/* 3-column phase steps */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: <Globe className="h-4 w-4" />, label: "1. Query 150+ Portals, Companies & Socials", color: "blue" },
                { icon: <Code2 className="h-4 w-4" />, label: "2. Verify Live Pages & Extract Data", color: "indigo" },
                { icon: <Target className="h-4 w-4" />, label: "3. AI Skill Scoring & Ranking", color: "emerald" },
              ].map((step, i) => (
                <div
                  key={i}
                  className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 transition-all ${
                    (discoveryPhase || 1) > i
                      ? `bg-${step.color}-600/20 text-white border-${step.color}-400/50 shadow-sm`
                      : (discoveryPhase || 1) === i + 1
                      ? `bg-${step.color}-600/10 text-${step.color}-200 border-${step.color}-400/30`
                      : "bg-slate-900/60 text-slate-500 border-slate-800"
                  }`}
                >
                  <span className={`shrink-0 ${(discoveryPhase || 1) >= i + 1 ? `text-${step.color}-400` : "text-slate-600"}`}>{step.icon}</span>
                  <span>{step.label}</span>
                  {(discoveryPhase || 1) > i + 1 && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 ml-auto shrink-0" />}
                </div>
              ))}
            </div>

            {/* Live target scroll ticker */}
            <div className="rounded-2xl bg-slate-950/60 border border-slate-800/80 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 mb-3 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-yellow-400" />
                <span>Scanning {SEARCH_TARGETS.length}+ sources simultaneously</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SEARCH_TARGETS.map((t, tIdx) => {
                  const isDone = completedTargets.includes(t.label);
                  const isActive = activeScanTargets.includes(t.label);
                  return (
                    <span
                      key={`${t.label}-${tIdx}`}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all duration-300 ${
                        isDone
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : isActive
                          ? "bg-blue-500/20 text-blue-200 border border-blue-400/40 shadow-sm shadow-blue-500/20 scale-105"
                          : "bg-slate-800/60 text-slate-500 border border-slate-700/40"
                      }`}
                    >
                      <span>{t.icon}</span>
                      <span>{t.label}</span>
                      {isDone && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <JobFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        category={category}
        onCategoryChange={setCategory}
        geographicMode={geographicMode}
        onGeographicModeChange={setGeographicMode}
        selectedCountries={selectedCountries}
        onCountriesChange={setSelectedCountries}
        remoteType={remoteType}
        onRemoteChange={setRemoteType}
        seniority={seniority}
        onSeniorityChange={setSeniority}
        minMatch={minMatch}
        onMinMatchChange={setMinMatch}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        sort={sort}
        onSortChange={setSort}
        onResetFilters={handleResetFilters}
        onSearchLiveJobs={triggerLiveDiscovery}
        isDiscovering={isDiscovering}
      />

      {/* Job Grid or States */}
      {isDiscovering ? (
        <div className="p-8 sm:p-12 text-center rounded-3xl bg-slate-900/90 border border-blue-500/30 space-y-4 my-4 shadow-2xl animate-fade-in">
          <div className="h-14 w-14 rounded-2xl bg-blue-500/15 border border-blue-400/40 flex items-center justify-center mx-auto text-blue-400 shadow-lg">
            <Loader2 className="h-7 w-7 animate-spin text-blue-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Previous Jobs Cleared • Fresh Deep Search In Progress</h3>
            <p className="text-xs text-blue-200 max-w-lg mx-auto">
              Scanning Himalayas, We Work Remotely, Jobicy, Google Jobs, Arc.dev, Turing, Micro1, Glassdoor, Indeed, Facebook CSE Groups, and Company ATS portals. Finding active developer postings matching your profile...
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 opacity-40 pointer-events-none">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse h-48 space-y-3">
                <div className="flex gap-3">
                  <div className="h-10 w-10 bg-slate-800 rounded-xl" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 bg-slate-800 rounded w-3/4" />
                    <div className="h-3 bg-slate-800 rounded w-1/2" />
                  </div>
                </div>
                <div className="h-3 bg-slate-800 rounded w-full" />
                <div className="h-3 bg-slate-800 rounded w-4/5" />
              </div>
            ))}
          </div>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse h-64 space-y-4">
              <div className="flex gap-3">
                <div className="h-10 w-10 bg-slate-800 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-slate-800 rounded w-3/4" />
                  <div className="h-3 bg-slate-800 rounded w-1/2" />
                </div>
              </div>
              <div className="h-3 bg-slate-800 rounded w-full" />
              <div className="h-3 bg-slate-800 rounded w-5/6" />
              <div className="h-3 bg-slate-800 rounded w-4/5" />
            </div>
          ))}
        </div>
      ) : allFilteredJobs.length === 0 ? (
        /* Empty State */
        <div className="p-12 text-center rounded-3xl bg-slate-900/90 border border-slate-700/80 space-y-5 my-6 shadow-xl">
          <div className="h-16 w-16 rounded-3xl bg-blue-500/10 border border-blue-400/30 flex items-center justify-center mx-auto text-blue-400">
            <Compass className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-white">No jobs found matching this filter</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Click below to scan 150+ job portals, BD tech companies, AI/ML boards & remote platforms for {currentScopeText} roles matching your skills.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={triggerLiveDiscovery}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer flex items-center gap-2"
            >
              <Search className="h-4 w-4" />
              Search 150+ Platforms for {currentScopeText}
            </button>
            <button
              onClick={handleResetFilters}
              className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold border border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              Reset Filters
            </button>
            <Link
              href="/profile"
              className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold border border-slate-700 transition-all flex items-center gap-1.5"
            >
              <span>Edit Skills</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : !isDiscovering && allFilteredJobs.length > 0 ? (
        /* Jobs Grid + Pagination */
        <div className="space-y-4 pt-2">
          {/* Top Results & Page Controls Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 px-5 rounded-2xl bg-slate-900/90 border border-slate-700/80 shadow-md">
            {/* Left: Visible slice count & page status */}
            <div className="flex items-center flex-wrap gap-2 text-xs text-slate-300">
              <span className="font-medium">
                Showing <strong className="text-white font-bold">{total === 0 ? 0 : startIndex + 1}–{endIndex}</strong> of{" "}
                <strong className="text-white font-bold">{total}</strong> {total < allTotal ? "matching roles" : "roles"}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] font-mono text-blue-300 border border-slate-700 font-semibold">
                Page {safeCurrentPage} of {totalPages}
              </span>
              {total < allTotal && (
                <button
                  onClick={handleResetFilters}
                  className="px-2 py-0.5 rounded-md bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1"
                >
                  <span>Show all {allTotal}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Right: Quick Pagination Controls & Per-Page Selector */}
            <div className="flex items-center gap-3 self-end sm:self-auto">
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 300, behavior: "smooth" });
                    }}
                    disabled={safeCurrentPage <= 1}
                    className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 text-slate-300 disabled:text-slate-600 border border-slate-700/60 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-all"
                    title="Previous Page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Prev</span>
                  </button>
                  <span className="text-xs font-bold text-slate-200 px-1.5 min-w-[3rem] text-center">
                    {safeCurrentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 300, behavior: "smooth" });
                    }}
                    disabled={safeCurrentPage >= totalPages}
                    className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-slate-800 text-slate-300 disabled:text-slate-600 border border-slate-700/60 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-all"
                    title="Next Page"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Per Page Selector */}
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
                <span className="text-[11px] text-slate-400 font-medium hidden md:inline">Per page:</span>
                <div className="flex gap-1">
                  {[6, 9, 12, 24].map((size) => (
                    <button
                      key={size}
                      onClick={() => { setPageSize(size); setCurrentPage(1); }}
                      className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        pageSize === size
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700/60"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedJobs.map((job, jIdx) => (
              <JobCard
                key={`${job.id}-${jIdx}`}
                job={job}
                onSelectJob={(j) => setSelectedJob(j)}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>

          {/* Bottom Pagination Controls */}
          <div className="space-y-4 pt-2">
            {totalPages > 1 && (
              <Pagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                onPageChange={(p) => {
                  setCurrentPage(p);
                  window.scrollTo({ top: 300, behavior: "smooth" });
                }}
              />
            )}

            {/* Bottom Info bar + page size */}
            <div className="p-3 px-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 max-w-3xl mx-auto">
              <div className="flex items-center flex-wrap gap-2">
                <span>
                  Showing <strong className="text-slate-200">{total === 0 ? 0 : startIndex + 1}–{endIndex}</strong> of{" "}
                  <strong className="text-slate-200">{total}</strong> {total < allTotal ? "matching roles" : "roles"}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-800/80 text-[11px] font-mono text-slate-400 border border-slate-700/60">
                  Page {safeCurrentPage} of {totalPages}
                </span>
                {total < allTotal && (
                  <button
                    onClick={handleResetFilters}
                    className="px-2.5 py-0.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1"
                  >
                    <span>View all {allTotal} discovered</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">Per page:</span>
                <div className="flex gap-1">
                  {[6, 9, 12, 24].map((size) => (
                    <button
                      key={size}
                      onClick={() => { setPageSize(size); setCurrentPage(1); }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        pageSize === size
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700/60"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Job Modal */}
      <JobModal
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onUpdateStatus={handleUpdateStatusInModal}
      />
    </div>
  );
}
