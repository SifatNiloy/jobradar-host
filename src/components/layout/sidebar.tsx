"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Bookmark, KanbanSquare, User, Globe, Cpu, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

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
    label: "Applications",
    href: "/applications",
    icon: KanbanSquare,
  }
];

export function Sidebar() {
  const pathname = usePathname();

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

      {/* AI System Footnote */}
      <div className="p-4 m-3 rounded-2xl border border-slate-700/80 bg-slate-950/60 shadow-inner">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Cpu className="h-4 w-4" />
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-bold text-white truncate">Local AI Model</p>
            <p className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
              llama3.1:8b (Ollama)
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
