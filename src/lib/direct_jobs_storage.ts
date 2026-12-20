import { DirectJob } from "@/types/direct_job";
import { dataFile, readJson, writeJson } from "@/server/json-store";

/**
 * Storage for "BD direct radar" posts (Facebook groups, LinkedIn posts, career portals).
 * Only posts collected by the scraper are stored; there is no built-in sample data.
 *
 * Freshness (`postedDaysAgo`, `postedAgo`) is derived from `postedDate` every time the data is
 * read, so a post scraped last week is shown as a week old instead of keeping its scrape-time age.
 */

const DIRECT_JOBS_FILE = () => dataFile("direct_jobs.json");

/** Posts older than this are dropped when the file is saved. */
export const DIRECT_RETENTION_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

function isUsableUrl(url?: string) {
  if (!url) return false;
  return !url.includes("linkedin.com/jobs/search") && !url.includes("linkedin.com/company");
}

export function daysSince(dateStr: string | undefined, fallbackDays: number | undefined, now = Date.now()): number {
  if (dateStr) {
    const ms = new Date(dateStr).getTime();
    if (!Number.isNaN(ms)) return Math.max(0, Math.floor((now - ms) / DAY_MS));
  }
  return fallbackDays ?? 0;
}

export function agoLabel(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
}

function withFreshness(job: DirectJob, now: number): DirectJob {
  const days = daysSince(job.postedDate, job.postedDaysAgo, now);
  return { ...job, postedDaysAgo: days, postedAgo: agoLabel(days) };
}

export async function getStoredDirectJobs(): Promise<DirectJob[]> {
  const raw = readJson<DirectJob[]>(DIRECT_JOBS_FILE(), () => []).value;
  const now = Date.now();
  return (Array.isArray(raw) ? raw : []).filter((j) => isUsableUrl(j.sourceUrl)).map((j) => withFreshness(j, now));
}

export async function saveStoredDirectJobs(jobs: DirectJob[]): Promise<DirectJob[]> {
  const now = Date.now();
  const kept = jobs
    .filter((j) => isUsableUrl(j.sourceUrl))
    .map((j) => withFreshness(j, now))
    .filter((j) => j.postedDaysAgo <= DIRECT_RETENTION_DAYS);
  writeJson(DIRECT_JOBS_FILE(), kept);
  return kept;
}
