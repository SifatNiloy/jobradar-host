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

  const curr = (currency || "USD").toUpperCase();
  let formatter: { format: (n: number) => string };
  try {
    formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: curr, maximumFractionDigits: 0 });
  } catch {
    // Sources sometimes send non-ISO codes such as "Tk"; fall back to plain numbers.
    formatter = { format: (n: number) => `${curr} ${Math.round(n).toLocaleString("en-US")}` };
  }

  const periodLabel = period === "hourly" ? "/hr" : period === "monthly" ? "/mo" : "/yr";

  if (min && max && min !== max) {
    return `${formatter.format(min)} - ${formatter.format(max)} ${periodLabel}`;
  }
  if (min) return `From ${formatter.format(min)} ${periodLabel}`;
  if (max) return `Up to ${formatter.format(max)} ${periodLabel}`;
  return "Salary not disclosed";
}

export function formatRelativeTime(dateInput?: string | Date | null): string {
  if (!dateInput) return "Date not found";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (!date || isNaN(date.getTime())) return "Date not found";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();

  // If in future slightly due to timezone/clock differences (< 10 mins)
  if (diffMs < 0) {
    if (diffMs > -10 * 60 * 1000) return "Just posted";
    return "Date not found";
  }

  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays === 0) {
    if (diffHours === 0) {
      if (diffMin <= 10) return "Just posted";
      return `${diffMin}m ago`;
    }
    return diffHours === 1 ? "1h ago" : `${diffHours}h ago`;
  }
  if (diffDays === 1) return "1d ago";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return weeks <= 1 ? "1w ago" : `${weeks}w ago`;
  }
  const months = Math.floor(diffDays / 30);
  if (months < 12) return months <= 1 ? "1mo ago" : `${months}mo ago`;
  const years = Math.floor(diffDays / 365);
  return years <= 1 ? "1y ago" : `${years}y ago`;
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
