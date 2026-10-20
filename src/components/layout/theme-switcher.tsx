"use client";

import { useState, useRef, useEffect } from "react";
import { useTheme, THEMES } from "@/providers/theme-provider";
import { Palette, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const { theme, setTheme, currentConfig } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (compact) {
    return (
      <div className="flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-slate-800">
        {THEMES.map((t) => {
          const isActive = theme === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              title={`${t.name} (${t.description})`}
              className={cn(
                "h-7 w-7 rounded-lg flex items-center justify-center text-xs transition-all cursor-pointer",
                isActive
                  ? "bg-slate-800 text-white shadow-sm scale-105 border border-slate-700"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
              )}
            >
              <span>{t.icon}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all text-xs font-semibold cursor-pointer shadow-sm",
          "bg-slate-900/80 hover:bg-slate-800/90 border-slate-700/80 hover:border-slate-600 text-slate-200"
        )}
      >
        <span className="text-sm">{currentConfig.icon}</span>
        <span className="hidden sm:inline-block font-medium">{currentConfig.name}</span>
        <span 
          className="h-2 w-2 rounded-full inline-block shadow-xs" 
          style={{ backgroundColor: currentConfig.accentColor }} 
        />
        <ChevronDown className={cn("h-3.5 w-3.5 text-slate-400 transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900/95 border border-slate-700/90 shadow-2xl backdrop-blur-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-2 border-b border-slate-800/80 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-blue-400" />
              Theme Mode
            </span>
            <span className="text-[10px] text-slate-500 font-mono">4 Themes</span>
          </div>

          <div className="space-y-1">
            {THEMES.map((t) => {
              const isSelected = theme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTheme(t.id);
                    setIsOpen(false);
                  }}
                  className={cn(
                    "w-full text-left p-2.5 rounded-xl flex items-center justify-between transition-all group cursor-pointer",
                    isSelected
                      ? "bg-slate-800/90 border border-slate-700/80 shadow-inner"
                      : "hover:bg-slate-800/50 border border-transparent"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <div 
                      className="h-7 w-7 rounded-lg flex items-center justify-center text-sm shadow-inner shrink-0"
                      style={{ backgroundColor: t.bgPreview, border: `1px solid ${t.accentColor}30` }}
                    >
                      <span>{t.icon}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={cn("text-xs font-bold", isSelected ? "text-white" : "text-slate-300 group-hover:text-white")}>
                          {t.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-tight">
                        {t.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span 
                      className="h-2 w-2 rounded-full inline-block"
                      style={{ backgroundColor: t.accentColor }} 
                    />
                    {isSelected && (
                      <Check className="h-4 w-4 text-blue-400 shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
