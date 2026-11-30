/** Display helpers for job listings (client-safe). */

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export function postedLabel(postedAt?: string | null): { label: string; tone: Tone; title: string } {
  if (!postedAt) return { label: "Date unknown", tone: "neutral", title: "The source did not publish a posting date" };
  const ms = new Date(postedAt).getTime();
  if (Number.isNaN(ms)) return { label: "Date unknown", tone: "neutral", title: "Unreadable posting date" };
  const diff = Date.now() - ms;
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(hours / 24);
  const title = `Posted ${new Date(ms).toLocaleString()}`;
  if (diff < 0) return { label: "Just posted", tone: "success", title };
  if (hours < 1) return { label: "Just posted", tone: "success", title };
  if (hours < 24) return { label: `${hours}h ago`, tone: "success", title };
  if (days < 3) return { label: `${days}d ago`, tone: "success", title };
  if (days < 7) return { label: `${days}d ago`, tone: "info", title };
  if (days < 30) return { label: `${Math.floor(days / 7)}w ago`, tone: "neutral", title };
  return { label: `${Math.floor(days / 30)}mo ago`, tone: "warning", title };
}

export function formatMoney(
  min?: number | null,
  max?: number | null,
  currency?: string | null,
  period?: string | null
): string | null {
  if (!min && !max) return null;
  const code = (currency || "USD").toUpperCase();
  let fmt: (n: number) => string;
  try {
    const nf = new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 0, notation: "compact" });
    fmt = (n) => nf.format(n);
  } catch {
    fmt = (n) => `${code} ${Math.round(n).toLocaleString()}`;
  }
  const suffix = period === "hourly" ? "/hr" : period === "monthly" ? "/mo" : "/yr";
  if (min && max && min !== max) return `${fmt(min)}–${fmt(max)}${suffix}`;
  return `${fmt((min || max) as number)}${suffix}`;
}

export function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Deterministic hue for a company avatar, so each company keeps the same color. */
export function hueFor(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

export function matchTone(score: number): Tone {
  if (score >= 75) return "success";
  if (score >= 50) return "warning";
  return "neutral";
}

export function capitalize(s?: string | null): string {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const SAVED_STATUS_META: Record<string, { label: string; tone: Tone }> = {
  SAVED: { label: "Saved", tone: "accent" },
  INTERESTED: { label: "Interested", tone: "info" },
  APPLIED: { label: "Applied", tone: "warning" },
  INTERVIEW: { label: "Interviewing", tone: "success" },
  OFFER: { label: "Offer", tone: "success" },
  REJECTED: { label: "Closed", tone: "neutral" },
};

/** "just now", "5 min ago", "3 h ago", "2 days ago", or a date for anything older than a month. */
export function timeAgo(iso?: string | null): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}
