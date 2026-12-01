"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronsLeft, ChevronsRight, Menu, Moon, Sun } from "lucide-react";
import { RadarLogo } from "@/components/ui/radar-logo";
import { Sheet } from "@/components/ui/overlay";
import { useTheme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, findNavItem } from "./nav-config";

interface AIStatus {
  provider: "gemini" | "ollama" | "heuristic";
  providerName: string;
  displayName: string;
  status: "online" | "fallback" | "offline";
  description: string;
}

const COLLAPSE_KEY = "jobradar-sidebar-collapsed";

function useAIStatus() {
  return useQuery<AIStatus>({
    queryKey: ["ai-status"],
    queryFn: async () => {
      const res = await fetch("/api/ai/status");
      if (!res.ok) throw new Error("Failed to load AI status");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
    refetchIntervalInBackground: false,
  });
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/discover" className="flex items-center gap-2.5 min-w-0">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg">
        <RadarLogo className="h-5 w-5" />
      </span>
      {!collapsed && (
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-fg leading-tight">JobRadar</span>
          <span className="block text-[11px] text-fg-subtle leading-tight">Job search copilot</span>
        </span>
      )}
    </Link>
  );
}

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const current = findNavItem(pathname)?.href;
  return (
    <nav className="flex flex-col gap-5" aria-label="Main">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
              {group.label}
            </div>
          )}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = current === item.href;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : item.description}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                      collapsed && "justify-center px-0",
                      active
                        ? "bg-accent/12 text-fg font-medium"
                        : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active ? "text-accent" : "text-fg-subtle group-hover:text-fg-muted")} />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {!collapsed && item.badge && (
                      <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function AIStatusPill({ collapsed }: { collapsed?: boolean }) {
  const { data, isLoading } = useAIStatus();
  const tone =
    data?.provider === "gemini" ? "bg-success" : data?.provider === "ollama" ? "bg-info" : "bg-warning";
  const label = isLoading ? "Checking AI…" : data?.provider === "heuristic" ? "AI offline · rules only" : data?.providerName;
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-xs",
        collapsed && "justify-center px-0"
      )}
      title={data?.description || "AI engine status"}
    >
      <span className={cn("h-2 w-2 shrink-0 rounded-full", isLoading ? "bg-fg-subtle animate-pulse" : tone)} />
      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate font-medium text-fg">{label}</span>
          {data?.provider !== "heuristic" && data?.displayName && (
            <span className="block truncate text-[11px] text-fg-subtle">{data.displayName}</span>
          )}
        </span>
      )}
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = findNavItem(pathname);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !c;
    });
  };

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[60px]" : "w-60"
        )}
      >
        <div className={cn("flex h-14 items-center border-b border-line px-3", collapsed && "justify-center px-0")}>
          <Brand collapsed={collapsed} />
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-4">
          <NavList collapsed={collapsed} />
        </div>
        <div className="space-y-2 border-t border-line p-2">
          <AIStatusPill collapsed={collapsed} />
          <button
            type="button"
            onClick={toggleCollapsed}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-xs text-fg-subtle hover:bg-surface-2 hover:text-fg"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Mobile navigation */}
      <Sheet open={mobileOpen} onClose={() => setMobileOpen(false)} side="left" widthClass="max-w-[280px]" hideHeader>
        <div className="flex h-14 items-center border-b border-line px-4">
          <Brand />
        </div>
        <div className="px-2 py-4">
          <NavList onNavigate={() => setMobileOpen(false)} />
        </div>
        <div className="border-t border-line p-3">
          <AIStatusPill />
        </div>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            {current ? (
              <>
                <span className="hidden text-fg-subtle sm:inline">{current.group}</span>
                <span className="hidden text-fg-subtle sm:inline">/</span>
                <span className="truncate font-medium text-fg">{current.label}</span>
              </>
            ) : (
              <span className="font-medium text-fg">JobRadar</span>
            )}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
