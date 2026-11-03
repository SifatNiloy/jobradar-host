"use client";

import { useState } from "react";
import { Search, ArrowUpDown, X, Globe, MapPin, Check, ChevronDown, Code2, Loader2, Sparkles, Bot, Brain, Database, Cpu, Tag, UserCheck } from "lucide-react";
import { RoleCategory } from "@/types/job";

export type GeographicMode = "all" | "worldwide" | "countries";

interface JobFiltersProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  category: RoleCategory;
  onCategoryChange: (cat: RoleCategory) => void;
  geographicMode: GeographicMode;
  onGeographicModeChange: (mode: GeographicMode) => void;
  selectedCountries: string[];
  onCountriesChange: (countries: string[]) => void;
  remoteType: string;
  onRemoteChange: (r: string) => void;
  seniority: string;
  onSeniorityChange: (s: string) => void;
  minMatch: number;
  onMinMatchChange: (m: number) => void;
  dateRange: string;
  onDateRangeChange: (d: string) => void;
  sort: string;
  onSortChange: (s: string) => void;
  onResetFilters: () => void;
  onSearchLiveJobs?: () => void;
  isDiscovering?: boolean;
}

export const AVAILABLE_COUNTRIES = [
  { id: "bangladesh", label: "Bangladesh", flag: "🇧🇩" },
  { id: "usa", label: "United States", flag: "🇺🇸" },
  { id: "uk", label: "United Kingdom", flag: "🇬🇧" },
  { id: "germany", label: "Germany", flag: "🇩🇪" },
  { id: "canada", label: "Canada", flag: "🇨🇦" },
  { id: "australia", label: "Australia", flag: "🇦🇺" },
  { id: "india", label: "India", flag: "🇮🇳" },
  { id: "singapore", label: "Singapore", flag: "🇸🇬" },
  { id: "netherlands", label: "Netherlands", flag: "🇳🇱" },
  { id: "uae", label: "United Arab Emirates", flag: "🇦🇪" },
  { id: "sweden", label: "Sweden", flag: "🇸🇪" },
  { id: "japan", label: "Japan", flag: "🇯🇵" },
  { id: "france", label: "France", flag: "🇫🇷" },
  { id: "ireland", label: "Ireland", flag: "🇮🇪" },
  { id: "switzerland", label: "Switzerland", flag: "🇨🇭" },
  { id: "poland", label: "Poland", flag: "🇵🇱" },
  { id: "spain", label: "Spain", flag: "🇪🇸" },
  { id: "brazil", label: "Brazil", flag: "🇧🇷" },
  { id: "estonia", label: "Estonia", flag: "🇪🇪" },
  { id: "denmark", label: "Denmark", flag: "🇩🇰" },
  { id: "norway", label: "Norway", flag: "🇳🇴" },
  { id: "finland", label: "Finland", flag: "🇫🇮" },
  { id: "austria", label: "Austria", flag: "🇦🇹" },
  { id: "belgium", label: "Belgium", flag: "🇧🇪" },
  { id: "portugal", label: "Portugal", flag: "🇵🇹" },
  { id: "italy", label: "Italy", flag: "🇮🇹" },
  { id: "new-zealand", label: "New Zealand", flag: "🇳🇿" },
  { id: "malaysia", label: "Malaysia", flag: "🇲🇾" },
  { id: "south-korea", label: "South Korea", flag: "🇰🇷" },
  { id: "saudi-arabia", label: "Saudi Arabia", flag: "🇸🇦" },
  { id: "qatar", label: "Qatar", flag: "🇶🇦" },
  { id: "turkey", label: "Turkey", flag: "🇹🇷" },
  { id: "south-africa", label: "South Africa", flag: "🇿🇦" },
  { id: "pakistan", label: "Pakistan", flag: "🇵🇰" },
  { id: "vietnam", label: "Vietnam", flag: "🇻🇳" },
  { id: "indonesia", label: "Indonesia", flag: "🇮🇩" },
  { id: "philippines", label: "Philippines", flag: "🇵🇭" },
  { id: "mexico", label: "Mexico", flag: "🇲🇽" },
  { id: "argentina", label: "Argentina", flag: "🇦🇷" },
  { id: "colombia", label: "Colombia", flag: "🇨🇴" }
];

export function JobFilters({
  searchQuery,
  onSearchChange,
  category,
  onCategoryChange,
  geographicMode,
  onGeographicModeChange,
  selectedCountries,
  onCountriesChange,
  remoteType,
  onRemoteChange,
  seniority,
  onSeniorityChange,
  minMatch,
  onMinMatchChange,
  dateRange,
  onDateRangeChange,
  sort,
  onSortChange,
  onResetFilters,
  onSearchLiveJobs,
  isDiscovering = false
}: JobFiltersProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  const toggleCountry = (id: string) => {
    if (geographicMode !== "countries") {
      onGeographicModeChange("countries");
    }
    if (selectedCountries.includes(id)) {
      const next = selectedCountries.filter((c) => c !== id);
      onCountriesChange(next);
      if (next.length === 0) {
        onGeographicModeChange("all");
      }
    } else {
      onCountriesChange([...selectedCountries, id]);
    }
  };

  const filteredCountryOptions = AVAILABLE_COUNTRIES.filter((c) =>
    c.label.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const hasActiveFilters =
    category !== "all" ||
    geographicMode !== "all" ||
    selectedCountries.length > 0 ||
    remoteType !== "all" ||
    seniority !== "all" ||
    minMatch > 0 ||
    dateRange !== "all" ||
    searchQuery.length > 0;

  const DISCOVERY_TRACKS: {
    id: RoleCategory;
    title: string;
    subtitle: string;
    badge: string;
    icon: string;
  }[] = [
    {
      id: "my_skills",
      title: "1. My Skills Only",
      subtitle: "Aligns with keywords in My Skills & Profile",
      badge: "Profile Aligned",
      icon: "🎯"
    },
    {
      id: "software_engineering",
      title: "2. All Software Engineering",
      subtitle: "Python, JS, MERN, Go, Rust, Java, PHP, Laravel",
      badge: "Full Stack & Langs",
      icon: "💻"
    },
    {
      id: "ai_engineering",
      title: "3. AI Engineering Jobs",
      subtitle: "Prompt Eng, LLMs, GenAI, AI Agents",
      badge: "LLM & GenAI",
      icon: "🤖"
    },
    {
      id: "data_engineering",
      title: "4. Data Engineering Jobs",
      subtitle: "ETL, Pipelines, Spark, Snowflake, Databricks",
      badge: "Big Data & ETL",
      icon: "🗄️"
    },
    {
      id: "machine_learning",
      title: "5. Machine Learning Jobs",
      subtitle: "Deep Learning, PyTorch, CV, NLP, MLOps",
      badge: "Models & Research",
      icon: "🧠"
    },
    {
      id: "devops",
      title: "6. DevOps Jobs",
      subtitle: "Kubernetes, Docker, Terraform, CI/CD, SRE",
      badge: "Infra & Cloud",
      icon: "⚡"
    },
    {
      id: "annotation",
      title: "7. Annotation Jobs",
      subtitle: "Photo, Video, Audio, DataAnnotation.tech, Outlier",
      badge: "Annotation & Labeling",
      icon: "🏷️"
    },
    {
      id: "all",
      title: "All Tech Opportunities",
      subtitle: "Universal worldwide search across all fields",
      badge: "All Categories",
      icon: "🌐"
    }
  ];

  const getTrackDescription = () => {
    switch (category) {
      case "my_skills":
        return "🎯 Profile Aligned Mode: Takes every keyword from your 'My Skills & Profile' section, finding and filtering jobs that align with your skills only.";
      case "software_engineering":
      case "swe":
      case "mern":
      case "python":
        return "💻 All Software Engineering Mode: Discovers all software engineering related jobs (Python, JavaScript, MERN stack, Go, Rust, Java, PHP/Laravel, Backend, Frontend, Web) respecting all active filters.";
      case "ai_engineering":
      case "ml_ai":
        return "🤖 AI Engineering Mode: Discovers all jobs related to AI engineering (LLM, Prompt Engineering, Generative AI, AI Agents, LangChain, RAG) regardless of specific phrasing.";
      case "data_engineering":
        return "🗄️ Data Engineering Mode: Discovers ETL, Data Pipeline, Apache Spark, Snowflake, Databricks, and Big Data engineering positions worldwide.";
      case "machine_learning":
        return "🧠 Machine Learning Mode: Discovers Machine Learning, Deep Learning, Computer Vision, NLP, PyTorch, TensorFlow, and MLOps engineering positions.";
      case "devops":
        return "⚡ DevOps Mode: Discovers DevOps, Site Reliability (SRE), Platform Engineering, Kubernetes, Docker, Terraform, and cloud infrastructure roles.";
      case "annotation":
      case "data_annotation":
        return "🏷️ Annotation Mode: Discovers Photo, Video, Audio, and Text Annotation, Data Labeling, and AI Trainer opportunities (DataAnnotation.tech, Outlier, Mindrift, etc.).";
      default:
        return "🌐 All Tech Opportunities Mode: Crawls and displays all engineering disciplines and technical roles worldwide.";
    }
  };

  const getActionLabel = () => {
    if (isDiscovering) return "Discovering Live Jobs Worldwide...";
    switch (category) {
      case "my_skills":
        return "Discover Jobs Matching My Skills";
      case "software_engineering":
      case "swe":
      case "mern":
      case "python":
        return "Discover All Software Engineering Jobs";
      case "ai_engineering":
      case "ml_ai":
        return "Discover AI Engineering Jobs";
      case "data_engineering":
        return "Discover Data Engineering Jobs";
      case "machine_learning":
        return "Discover Machine Learning Jobs";
      case "devops":
        return "Discover DevOps Jobs";
      case "annotation":
      case "data_annotation":
        return "Discover Annotation Jobs";
      default:
        return "Discover Worldwide Tech Jobs";
    }
  };

  return (
    <div className="space-y-4 bg-slate-900/90 border border-slate-700/80 p-5 rounded-2xl shadow-xl backdrop-blur-md">
      {/* 1. Geographic Location Scope: All vs Worldwide Remote vs Specific Countries */}
      <div className="space-y-3 pb-3.5 border-b border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-blue-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              1. Location & Country Targeting
            </span>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            {geographicMode === "all"
              ? "Showing all locations without geographic restriction"
              : geographicMode === "worldwide"
              ? "🌐 Filtered strictly to global remote roles"
              : selectedCountries.length > 0
              ? `📍 ${selectedCountries.length} country selected (${selectedCountries
                  .map((id) => AVAILABLE_COUNTRIES.find((c) => c.id === id)?.label || id)
                  .join(", ")})`
              : "Choose one or multiple countries below"}
          </span>
        </div>

        {/* Primary Scope Modes */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode 1: All Locations */}
          <button
            type="button"
            onClick={() => {
              onGeographicModeChange("all");
              onCountriesChange([]);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-sm ${
              geographicMode === "all"
                ? "bg-blue-600 text-white border-blue-400 shadow-blue-500/20 scale-[1.02]"
                : "bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-750 hover:text-white"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>All Locations</span>
            {geographicMode === "all" && <Check className="h-3.5 w-3.5 ml-1" />}
          </button>

          {/* Mode 2: Worldwide / Remote Only */}
          <button
            type="button"
            onClick={() => {
              onGeographicModeChange("worldwide");
              onCountriesChange([]);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-sm ${
              geographicMode === "worldwide"
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400 shadow-emerald-500/20 scale-[1.02]"
                : "bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-750 hover:text-white"
            }`}
          >
            <span>🌍</span>
            <span>Worldwide / Remote Only</span>
            {geographicMode === "worldwide" && <Check className="h-3.5 w-3.5 ml-1" />}
          </button>

          <div className="h-6 w-[1px] bg-slate-700 mx-1 hidden sm:block" />

          {/* Popular Quick Country Multi-Select Chips (Starting with Bangladesh) */}
          {AVAILABLE_COUNTRIES.slice(0, 7).map((c) => {
            const isSelected = geographicMode === "countries" && selectedCountries.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCountry(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-500/20 scale-[1.02]"
                    : "bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                }`}
              >
                <span>{c.flag}</span>
                <span>{c.label}</span>
                {isSelected && <Check className="h-3 w-3" />}
              </button>
            );
          })}

          {/* Multi-Country Selector Dropdown for 40+ countries */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                geographicMode === "countries" && selectedCountries.length > 0
                  ? "bg-slate-800 text-indigo-300 border-indigo-500/50"
                  : "bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700"
              }`}
            >
              <span>More Countries ({AVAILABLE_COUNTRIES.length - 7})</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {isDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 p-3 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-40 space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="text-xs font-bold text-slate-200">Select Countries</span>
                  <span className="text-[11px] text-slate-400">Multi-select enabled</span>
                </div>

                <input
                  type="text"
                  placeholder="Search country..."
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />

                <div className="max-h-56 overflow-y-auto space-y-1 pt-1 pr-1">
                  {filteredCountryOptions.map((c) => {
                    const isSelected = selectedCountries.includes(c.id);
                    return (
                      <div
                        key={c.id}
                        onClick={() => toggleCountry(c.id)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          isSelected ? "bg-indigo-600/30 text-indigo-200 border border-indigo-500/40" : "text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{c.flag}</span>
                          <span>{c.label}</span>
                        </span>
                        {isSelected && <Check className="h-3.5 w-3.5 text-indigo-400" />}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => {
                      onCountriesChange([]);
                      onGeographicModeChange("all");
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
                  >
                    Clear selection
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen(false)}
                    className="px-3 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer hover:bg-blue-500"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Discovery Track & Target Role */}
      <div className="space-y-3 pb-3.5 border-b border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
              2. Discovery Track & Target Role
            </span>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            Toggle your target track, then click Discover Jobs below
          </span>
        </div>

        {/* Tracks Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DISCOVERY_TRACKS.map((track) => {
            const isSelected =
              category === track.id ||
              (track.id === "software_engineering" && (category === "swe" || category === "mern" || category === "python")) ||
              (track.id === "ai_engineering" && category === "ml_ai") ||
              (track.id === "annotation" && category === "data_annotation");

            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onCategoryChange(track.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 relative ${
                  isSelected
                    ? "bg-gradient-to-br from-blue-900/50 via-indigo-900/40 to-purple-900/50 border-blue-400 text-white shadow-md shadow-blue-500/20 ring-1 ring-blue-400/80 scale-[1.01]"
                    : "bg-slate-950/70 text-slate-300 border-slate-800 hover:bg-slate-800 hover:border-slate-700 hover:text-white"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{track.icon}</span>
                    <span className="text-xs font-bold truncate">{track.title}</span>
                  </div>
                  {isSelected ? (
                    <div className="h-4 w-4 rounded-full bg-blue-500 flex items-center justify-center shrink-0">
                      <Check className="h-2.5 w-2.5 text-white stroke-[3]" />
                    </div>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0 font-medium">
                      {track.badge}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 line-clamp-1 leading-snug">
                  {track.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Dynamic Mode Explainer Banner */}
        <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-slate-300 flex items-center gap-2.5">
          <div className="h-2 w-2 rounded-full bg-blue-400 shrink-0 animate-ping" />
          <p className="leading-relaxed">
            {getTrackDescription()}
          </p>
        </div>
      </div>

      {/* 3. Main Search Bar & Sorting */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by keywords (e.g. React, Next.js, TypeScript, Node.js, Frontend, company name)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative shrink-0 flex items-center">
            <ArrowUpDown className="absolute left-3 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort jobs by"
              className="pl-8 pr-8 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer appearance-none shadow-sm"
            >
              <option value="newest">Latest Jobs First (Newest)</option>
              <option value="best_match">Best AI Match</option>
              <option value="highest_salary">Highest Salary</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. Secondary Criteria: Work Type, Seniority, Minimum Match, Date */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {/* Work Arrangement */}
        <div className="flex items-center rounded-xl bg-slate-950 border border-slate-700 p-1 text-xs">
          <span className="text-[11px] font-semibold text-slate-400 px-2">Work Type:</span>
          {["all", "remote", "hybrid", "onsite"].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onRemoteChange(type)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all capitalize cursor-pointer ${
                remoteType === type
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {type === "all" ? "All Types" : type}
            </button>
          ))}
        </div>

        {/* Match Score Filter */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-300">
          <span className="font-semibold text-slate-400">Min AI Match:</span>
          <div className="flex items-center gap-1">
            {[0, 70, 80, 90].map((score) => (
              <button
                key={score}
                type="button"
                onClick={() => onMinMatchChange(score)}
                className={`px-2.5 py-0.5 rounded text-xs font-bold transition-all cursor-pointer ${
                  minMatch === score
                    ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {score === 0 ? "Any" : `${score}%+`}
              </button>
            ))}
          </div>
        </div>

        {/* Seniority */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-300">
          <span className="font-semibold text-slate-400">Level:</span>
          <div className="flex items-center gap-1">
            {[
              { id: "all", label: "All" },
              { id: "junior", label: "Junior" },
              { id: "mid", label: "Mid" },
              { id: "senior", label: "Senior" }
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSeniorityChange(s.id)}
                className={`px-2.5 py-0.5 rounded text-xs font-semibold transition-all cursor-pointer ${
                  seniority === s.id
                    ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date Filter */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-300">
          <span className="font-semibold text-slate-400">Date:</span>
          <div className="flex items-center gap-1">
            {[
              { id: "all", label: "All" },
              { id: "24h", label: "24h" },
              { id: "3d", label: "3d" },
              { id: "7d", label: "7d" },
              { id: "30d", label: "30d" }
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onDateRangeChange(d.id)}
                className={`px-2.5 py-0.5 rounded text-xs font-semibold transition-all cursor-pointer ${
                  dateRange === d.id
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* 4. Action Section: Search Live Jobs (Appears after choosing all filters) */}
      <div className="pt-4 border-t border-slate-800/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>
            Targeting: <strong className="text-slate-200">
              {geographicMode === "all"
                ? "All Locations"
                : geographicMode === "worldwide"
                ? "Worldwide / Remote Only"
                : selectedCountries.length > 0
                ? selectedCountries
                    .map((id) => AVAILABLE_COUNTRIES.find((c) => c.id === id)?.label || id)
                    .join(", ")
                : "All Locations"}
            </strong>
            {category !== "all" && <span> • Track: <strong className="text-indigo-300 capitalize">{category.replace(/_/g, " ")}</strong></span>}
            {remoteType !== "all" && <span> • <strong className="text-blue-300 capitalize">{remoteType}</strong></span>}
          </span>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto w-full sm:w-auto justify-end">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs text-rose-400 hover:text-rose-300 font-semibold underline px-2 cursor-pointer transition-colors"
            >
              Reset Filters
            </button>
          )}

          {onSearchLiveJobs && (
            <button
              type="button"
              onClick={onSearchLiveJobs}
              disabled={isDiscovering}
              title="Performs targeted live search across 160+ verified platforms, AI talent networks, and company ATS portals"
              className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition-all duration-200 disabled:opacity-60 cursor-pointer border border-blue-400/30 hover:scale-[1.02] active:scale-[0.98]"
            >
              {isDiscovering ? (
                <Loader2 className="h-4 w-4 animate-spin text-white" />
              ) : (
                <Search className="h-4 w-4 text-blue-200" />
              )}
              <span>{getActionLabel()}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
