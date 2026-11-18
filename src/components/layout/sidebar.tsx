"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Compass, Bookmark, User, Cpu, Zap, Bot, Brain, Mic, Target, Landmark, Radio } from "lucide-react";
import { RadarLogo } from "@/components/ui/radar-logo";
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
  },
  {
    label: "Discover Jobs",
    href: "/discover",
    icon: Compass,
    badge: "Live Feed",
    badgeColor: "bg-blue-500/15 text-blue-400 [data-theme=light]:text-blue-700 border-blue-500/30"
  },
  {
    label: "BD Govt & Bank Jobs",
    href: "/govt-jobs",
    icon: Landmark,
    badge: "Govt & Bank",
    badgeColor: "bg-emerald-500/15 text-emerald-400 [data-theme=light]:text-emerald-700 border-emerald-500/30"
  },
  {
    label: "BD Direct Radar",
    href: "/direct-jobs",
    icon: Radio,
    badge: "Direct BD",
    badgeColor: "bg-teal-500/15 text-teal-400 [data-theme=light]:text-teal-700 border-teal-500/30"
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
    badgeColor: "bg-indigo-500/15 text-indigo-400 [data-theme=light]:text-indigo-700 border-indigo-500/30"
  },
  {
    label: "AI Job Fit Analyzer",
    href: "/analyzer",
    icon: Target,
    badge: "Fit AI",
    badgeColor: "bg-cyan-500/15 text-cyan-400 [data-theme=light]:text-cyan-700 border-cyan-500/30"
  },
  {
    label: "Mock Interview",
    href: "/interview",
    icon: Mic,
    badge: "Voice AI",
    badgeColor: "bg-teal-500/15 text-teal-400 [data-theme=light]:text-teal-700 border-teal-500/30"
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
    <aside className="w-64 border-r border-slate-700/80 [data-theme=light]:border-slate-200 bg-slate-900/95 [data-theme=light]:bg-white flex flex-col justify-between shrink-0 h-screen sticky top-0 shadow-2xl [data-theme=light]:shadow-slate-200/50 backdrop-blur-md transition-colors duration-200 z-30">
      <div>
        {/* Brand Header with Authentic Radar Logo */}
        <div className="p-5 border-b border-slate-700/80 [data-theme=light]:border-slate-200 flex items-center justify-between bg-slate-950/40 [data-theme=light]:bg-slate-50/80">
          <Link href="/discover" className="flex items-center gap-3 group">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:scale-105 transition-transform text-white shrink-0">
              <RadarLogo className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black text-white [data-theme=light]:text-slate-900 tracking-tight leading-none">
                  JobRadar
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" title="Live Radar Active" />
              </div>
              <p className="text-[11px] text-slate-400 [data-theme=light]:text-slate-500 font-medium mt-1">Autonomous Job Hunter</p>
            </div>
          </Link>
        </div>

        {/* Navigation Section */}
        <div className="px-5 pt-5 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 [data-theme=light]:text-slate-500">
            Navigation
          </span>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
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
                    : "text-slate-300 [data-theme=light]:text-slate-700 hover:text-white [data-theme=light]:hover:text-slate-900 hover:bg-slate-800 [data-theme=light]:hover:bg-slate-100 border border-transparent"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className={cn("h-4 w-4 transition-colors shrink-0", isActive ? "text-white" : "text-slate-400 [data-theme=light]:text-slate-500 group-hover:text-blue-400 [data-theme=light]:group-hover:text-blue-600")} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-0.5 rounded-full border shadow-xs shrink-0",
                    isActive ? "bg-white/20 text-white border-white/30" : item.badgeColor
                  )}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Area: Theme Switcher & AI System Status */}
      <div className="p-3 space-y-2.5 border-t border-slate-800 [data-theme=light]:border-slate-200">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 [data-theme=light]:text-slate-500">Theme</span>
          <ThemeSwitcher compact />
        </div>

        {/* Dynamic AI System Status Tile */}
        <div 
          className={cn(
            "p-2.5 rounded-2xl border shadow-inner transition-all",
            isGemini && "border-cyan-500/30 bg-gradient-to-br from-slate-950 via-cyan-950/20 to-slate-950 [data-theme=light]:from-cyan-50/50 [data-theme=light]:to-white [data-theme=light]:border-cyan-200",
            isOllama && "border-emerald-500/30 bg-gradient-to-br from-slate-950 via-emerald-950/20 to-slate-950 [data-theme=light]:from-emerald-50/50 [data-theme=light]:to-white [data-theme=light]:border-emerald-200",
            isHeuristic && "border-amber-500/30 bg-gradient-to-br from-slate-950 via-amber-950/20 to-slate-950 [data-theme=light]:from-amber-50/50 [data-theme=light]:to-white [data-theme=light]:border-amber-200"
          )}
          title={aiStatus?.description || "Active AI Intelligence engine"}
        >
          <div className="flex items-center gap-2.5">
            <div 
              className={cn(
                "h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 shadow-xs",
                isGemini && "bg-cyan-500/20 border-cyan-500/30 text-cyan-400 [data-theme=light]:text-cyan-700",
                isOllama && "bg-emerald-500/20 border-emerald-500/30 text-emerald-400 [data-theme=light]:text-emerald-700",
                isHeuristic && "bg-amber-500/20 border-amber-500/30 text-amber-400 [data-theme=light]:text-amber-700"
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
                <p className="text-xs font-bold text-white [data-theme=light]:text-slate-900 truncate">
                  {isLoading ? "Detecting AI..." : (aiStatus?.providerName || "AI Engine")}
                </p>
                <span 
                  className={cn(
                    "text-[9px] font-bold px-1.5 py-0.2 rounded uppercase border",
                    isGemini && "bg-cyan-500/20 text-cyan-300 [data-theme=light]:text-cyan-700 border-cyan-500/40",
                    isOllama && "bg-emerald-500/20 text-emerald-300 [data-theme=light]:text-emerald-700 border-emerald-500/40",
                    isHeuristic && "bg-amber-500/20 text-amber-300 [data-theme=light]:text-amber-700 border-amber-500/40"
                  )}
                >
                  {isLoading ? "..." : (aiStatus?.isLocal ? "Local" : "Cloud")}
                </span>
              </div>
              <p 
                className={cn(
                  "text-[11px] font-medium flex items-center gap-1.5 truncate mt-0.5",
                  isGemini && "text-cyan-400 [data-theme=light]:text-cyan-700",
                  isOllama && "text-emerald-400 [data-theme=light]:text-emerald-700",
                  isHeuristic && "text-amber-400 [data-theme=light]:text-amber-700"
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
