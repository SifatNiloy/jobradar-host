"use client";

import { Compass } from "lucide-react";
import { ThemeSwitcher } from "./theme-switcher";

export function Header() {
  return (
    <header className="h-16 border-b border-slate-700/80 [data-theme=light]:border-slate-200 bg-slate-900/90 [data-theme=light]:bg-white/95 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs transition-colors duration-200">
      <div className="flex items-center gap-3">
        <h1 className="text-sm sm:text-base font-bold text-white [data-theme=light]:text-slate-900 flex items-center gap-2">
          <Compass className="h-4 w-4 text-blue-400 [data-theme=light]:text-blue-600" />
          <span>JobRadar Intelligence</span>
          <span className="hidden sm:inline-block text-xs font-normal text-slate-400 [data-theme=light]:text-slate-500">| Deep Web Job Discovery</span>
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <ThemeSwitcher />
      </div>
    </header>
  );
}
