"use client";

import { Sparkles } from "lucide-react";
import { ThemeSwitcher } from "./theme-switcher";

export function Header() {
  return (
    <header className="h-16 border-b border-slate-700/80 bg-slate-900/90 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-30 shadow-md">
      <div className="flex items-center gap-3">
        <h1 className="text-base font-bold text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-400" />
          <span>AI Job Hunter</span>
          <span className="hidden sm:inline-block text-xs font-normal text-slate-400">| Deep Web Job Discovery</span>
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <ThemeSwitcher />
      </div>
    </header>
  );
}
