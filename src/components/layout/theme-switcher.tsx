"use client";

import { useTheme } from "@/providers/theme-provider";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { theme, setTheme, toggleTheme } = useTheme();

  if (compact) {
    return (
      <div 
        className="flex items-center p-1 rounded-xl border border-slate-700/80 bg-slate-950/80 [data-theme=light]:border-slate-300 [data-theme=light]:bg-slate-100/90 shadow-inner"
        role="group"
        aria-label="Theme selector"
      >
        <button
          type="button"
          onClick={() => setTheme("dark")}
          title="Dark Mode (Deep obsidian & cyber blue)"
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
            theme === "dark"
              ? "bg-slate-800 text-blue-400 shadow-sm border border-slate-700"
              : "text-slate-400 hover:text-slate-200"
          )}
        >
          <Moon className="h-3.5 w-3.5" />
          <span className="text-[11px]">Dark</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme("light")}
          title="Light Mode (Crisp executive high-contrast light)"
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer",
            theme === "light"
              ? "bg-white text-amber-600 shadow-sm border border-slate-200"
              : "text-slate-400 hover:text-slate-600 [data-theme=light]:hover:text-slate-900"
          )}
        >
          <Sun className="h-3.5 w-3.5" />
          <span className="text-[11px]">Light</span>
        </button>
      </div>
    );
  }

  // Header Bar Switcher
  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={cn(
        "flex items-center gap-2 px-3.5 py-1.5 rounded-xl border transition-all text-xs font-bold cursor-pointer shadow-sm group",
        "bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 hover:border-slate-600 text-slate-200",
        "[data-theme=light]:bg-white [data-theme=light]:hover:bg-slate-50 [data-theme=light]:border-slate-300 [data-theme=light]:text-slate-800"
      )}
    >
      {theme === "dark" ? (
        <>
          <Moon className="h-4 w-4 text-blue-400 group-hover:rotate-12 transition-transform" />
          <span>Dark Mode</span>
        </>
      ) : (
        <>
          <Sun className="h-4 w-4 text-amber-500 group-hover:rotate-45 transition-transform" />
          <span>Light Mode</span>
        </>
      )}
    </button>
  );
}
