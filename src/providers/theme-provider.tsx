"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light";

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
    name: "Dark Mode",
    label: "Dark",
    icon: "🌙",
    description: "Deep obsidian & cyber blue",
    accentColor: "#3b82f6",
    bgPreview: "#090d16"
  },
  {
    id: "light",
    name: "Light Mode",
    label: "Light",
    icon: "☀️",
    description: "Crisp, executive high-contrast light",
    accentColor: "#2563eb",
    bgPreview: "#f8fafc"
  }
];

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  themes: ThemeConfig[];
  currentConfig: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("jobradar-theme") as string | null;
      if (stored === "light" || stored === "dark") {
        setThemeState(stored);
        applyTheme(stored);
      } else {
        // Fallback or migrate old "nord"/"violet" to "dark"
        setThemeState("dark");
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

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const currentConfig = THEMES.find((t) => t.id === theme) || THEMES[0];

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, themes: THEMES, currentConfig }}>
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
