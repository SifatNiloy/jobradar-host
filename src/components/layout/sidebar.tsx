"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Compass, Bookmark, User, Globe, Cpu, Sparkles, Zap, Bot, Brain, Mic } from "lucide-react";
import { ThemeSwitcher } from "./theme-switcher";
import { cn } from "@/lib/utils";

interface AIStatusResponse {
  provider: "gemini" | "ollama" | "heuristic";
  providerName: string;
  model: string;
  displayName: string;
  badgeText: string;
  isLocal: boolean;
  status: "online" | "fallback" | "offline";
  description: string;
}

const NAV_ITEMS = [
  {
    label: "My Skills & Profile",
    href: "/profile",
    icon: User,
    badge: "Step 1",
    badgeColor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
  },
  {
    label: "Job Sources & Sites",
    href: "/sources",
    icon: Globe,
    badge: "Step 2",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/30"
  },
  {
    label: "Discover Jobs",
    href: "/discover",
    icon: Compass,
    badge: "AI Feed",
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/30"
  },
  {
    label: "Saved Jobs",
    href: "/saved",
    icon: Bookmark,
  },
  {
    label: "AI Memory",
    href: "/memory",
    icon: Brain,
    badge: "Context",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/30"
  },
  {
    label: "AI Job Fit Analyzer",
    href: "/analyzer",
    icon: Sparkles,
    badge: "AI Chat",
    badgeColor: "bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-purple-300 border-purple-500/30"
  },
  {
    label: "Mock Interview",
    href: "/interview",
    icon: Mic,
    badge: "Voice AI",
    badgeColor: "bg-teal-500/20 text-teal-300 border-teal-500/30"
  }
];

export function Sidebar() {
  const pathname = usePathname();

  const { data: aiStatus, isLoading } = useQuery<AIStatusResponse>({
    queryKey: ["ai-status"],
    queryFn: async () => {
      const res = await fetch("/api/ai/status");
      if (!res.ok) throw new Error("Failed to load AI status");
      return res.json();
    },
    refetchInterval: 30000,
    staleTime: 20000,
  });

  const isGemini = aiStatus?.provider === "gemini";
  const isOllama = aiStatus?.provider === "ollama";
  const isHeuristic = aiStatus?.provider === "heuristic" || (!aiStatus && !isLoading);

  return (
    <aside className="w-64 border-r border-slate-700/80 bg-slate-900/95 flex flex-col justify-between shrink-0 h-screen sticky top-0 shadow-2xl backdrop-blur-md">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-700/80 flex items-center justify-between bg-slate-950/40">
          <Link href="/profile" className="flex items-center gap-3 group">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:scale-105 transition-transform">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-white tracking-tight flex items-center gap-1.5">
                JobRadar
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-blue-500/30 text-blue-300 border border-blue-400/40">AI</span>
              </span>
              <p className="text-xs text-slate-400 font-medium">Personal Job Agent</p>
            </div>
          </Link>
        </div>

        {/* Step-by-Step Navigation Label */}
        <div className="px-5 pt-5 pb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Workflow & Navigation
          </span>
        </div>

        <nav className="p-3 space-y-1.5">
          {NAV_ITEMS.map((item, index) => {
            const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all group",
                  isActive
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/25 border border-blue-400/40"
                    : "text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent"
                )}
              >
                <div className="flex items-center gap-3">
                  <span className={cn("text-xs font-mono font-bold w-3", isActive ? "text-blue-200" : "text-slate-500")}>
                    {index + 1}.
                  </span>
                  <Icon className={cn("h-4 w-4 transition-colors", isActive ? "text-white" : "text-slate-400 group-hover:text-blue-400")} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border shadow-sm", isActive ? "bg-white/20 text-white border-white/30" : item.badgeColor)}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Area: Theme Switcher & AI System Footnote */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Theme</span>
          <ThemeSwitcher compact />
        </div>

        {/* Dynamic AI System Footnote */}
        <div 
          className={cn(
            "p-3 rounded-2xl border shadow-inner transition-all",
            isGemini && "border-cyan-500/30 bg-gradient-to-br from-slate-950 via-cyan-950/20 to-slate-950",
            isOllama && "border-emerald-500/30 bg-gradient-to-br from-slate-950 via-emerald-950/20 to-slate-950",
            isHeuristic && "border-amber-500/30 bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950"
          )}
          title={aiStatus?.description || "Active AI Intelligence engine"}
        >
        <div className="flex items-center gap-3">
          <div 
            className={cn(
              "h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 shadow-sm",
              isGemini && "bg-cyan-500/20 border-cyan-500/30 text-cyan-400",
              isOllama && "bg-emerald-500/20 border-emerald-500/30 text-emerald-400",
              isHeuristic && "bg-amber-500/20 border-amber-500/30 text-amber-400"
            )}
          >
            {isGemini ? (
              <Zap className="h-4 w-4" />
            ) : isOllama ? (
              <Cpu className="h-4 w-4" />
            ) : (
              <Bot className="h-4 w-4" />
            )}
          </div>
          <div className="overflow-hidden min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs font-bold text-white truncate">
                {isLoading ? "Detecting AI..." : (aiStatus?.providerName || "AI Engine")}
              </p>
              <span 
                className={cn(
                  "text-[9px] font-bold px-1.5 py-0.2 rounded uppercase border",
                  isGemini && "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
                  isOllama && "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
                  isHeuristic && "bg-amber-500/20 text-amber-300 border-amber-500/40"
                )}
              >
                {isLoading ? "..." : (aiStatus?.isLocal ? "Local" : "Cloud")}
              </span>
            </div>
            <p 
              className={cn(
                "text-[11px] font-medium flex items-center gap-1.5 truncate mt-0.5",
                isGemini && "text-cyan-400",
                isOllama && "text-emerald-400",
                isHeuristic && "text-amber-400"
              )}
            >
              <span 
                className={cn(
                  "h-1.5 w-1.5 rounded-full inline-block shrink-0",
                  aiStatus?.status === "online" ? "animate-pulse" : "",
                  isGemini && "bg-cyan-400",
                  isOllama && "bg-emerald-400",
                  isHeuristic && "bg-amber-400"
                )} 
              />
              <span className="truncate">
                {isLoading ? "Connecting..." : (aiStatus?.displayName || "Rule Matcher")}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  </aside>
  );
}
