import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatSalary(
  min?: number | null,
  max?: number | null,
  currency?: string | null,
  period?: string | null
): string {
  if (!min && !max) return "Salary not disclosed";

  const curr = currency || "USD";
  const formatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: curr,
    maximumFractionDigits: 0,
  });

  const periodLabel = period === "hourly" ? "/hr" : period === "monthly" ? "/mo" : "/yr";

  if (min && max && min !== max) {
    return `${formatter.format(min)} - ${formatter.format(max)} ${periodLabel}`;
  }
  if (min) return `From ${formatter.format(min)} ${periodLabel}`;
  if (max) return `Up to ${formatter.format(max)} ${periodLabel}`;
  return "Salary not disclosed";
}

export function formatRelativeTime(dateInput?: string | Date | null): string {
  if (!dateInput) return "Recently posted";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "Recently posted";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  // If in future slightly due to timezone differences
  if (diffMs < 0) return "Recently posted";

  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays === 0) {
    if (diffHours === 0) {
      if (diffMin <= 5) return "Just posted";
      return `${diffMin}m ago`;
    }
    return `${diffHours}h ago`;
  }
  if (diffDays === 1) return "1 day ago";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks}w ago`;
  }
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(diffDays / 365);
  return `${years}y ago`;
}

export function getFreshnessBadge(dateInput?: string | Date | null): { label: string; color: string; isHot: boolean } {
  if (!dateInput) return { label: "Recent", color: "bg-slate-800 text-slate-300 border-slate-700", isHot: false };
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return { label: "Recent", color: "bg-slate-800 text-slate-300 border-slate-700", isHot: false };

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffHours <= 12) {
    return { label: "🔥 Hot • Just Posted", color: "bg-rose-500/20 text-rose-300 border-rose-500/30", isHot: true };
  }
  if (diffHours <= 24) {
    return { label: "⚡ Fresh • Today", color: "bg-amber-500/20 text-amber-300 border-amber-500/30", isHot: true };
  }
  if (diffHours <= 72) {
    return { label: "✨ New • Past 3 Days", color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30", isHot: false };
  }
  if (diffHours <= 168) {
    return { label: "📅 Active • This Week", color: "bg-blue-500/20 text-blue-300 border-blue-500/30", isHot: false };
  }
  return { label: formatRelativeTime(dateInput), color: "bg-slate-800/80 text-slate-400 border-slate-700/60", isHot: false };
}

export function decodeHtmlEntities(text?: string | null): string {
  if (!text) return "";
  let decoded = text
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8217;/g, "’")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&#8230;/g, "…")
    .replace(/&#038;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ");

  decoded = decoded.replace(/&#(\d+);/g, (_, dec) => {
    try {
      return String.fromCharCode(parseInt(dec, 10));
    } catch {
      return "";
    }
  });

  decoded = decoded.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    try {
      return String.fromCharCode(parseInt(hex, 16));
    } catch {
      return "";
    }
  });

  return decoded.trim();
}
