"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light" | "nord" | "violet";

export interface ThemeConfig {
  id: Theme;
  name: string;
  label: string;
  icon: string;
  description: string;
  accentColor: string;
  bgPreview: string;
}

export const THEMES: ThemeConfig[] = [
  {
    id: "dark",
    name: "Midnight Dark",
    label: "Midnight",
    icon: "🌙",
    description: "Deep obsidian & cyber blue",
    accentColor: "#3b82f6",
    bgPreview: "#090d16"
  },
  {
    id: "light",
    name: "Studio Light",
    label: "Studio",
    icon: "☀️",
    description: "Clean, crisp executive light",
    accentColor: "#2563eb",
    bgPreview: "#f8fafc"
  },
  {
    id: "nord",
    name: "Nord Emerald",
    label: "Emerald",
    icon: "🌲",
    description: "Forest deep night & mint",
    accentColor: "#10b981",
    bgPreview: "#061412"
  },
  {
    id: "violet",
    name: "Cyber Violet",
    label: "Violet",
    icon: "🌌",
    description: "Cosmic purple & neon violet",
    accentColor: "#8b5cf6",
    bgPreview: "#0a0618"
  }
];

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  themes: ThemeConfig[];
  currentConfig: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("jobradar-theme") as Theme | null;
      if (stored && (stored === "dark" || stored === "light" || stored === "nord" || stored === "violet")) {
        setThemeState(stored);
        applyTheme(stored);
      } else {
        applyTheme("dark");
      }
    } catch {
      applyTheme("dark");
    }
  }, []);

  const applyTheme = (t: Theme) => {
    const root = document.documentElement;
    root.setAttribute("data-theme", t);
    if (t === "light") {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.add("dark");
      root.classList.remove("light");
    }
  };

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem("jobradar-theme", newTheme);
      applyTheme(newTheme);
    } catch {}
  };

  const currentConfig = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themes: THEMES, currentConfig }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
