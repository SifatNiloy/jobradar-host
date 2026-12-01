import { Job, JobFacets, JobListItem, JobListResponse, JobMatchResult, JobQueryParams, FacetCount } from "@/types/job";
import { UserProfile } from "@/types/profile";
import { getJobsSnapshot, getSavedEntriesSnapshot, getStoredProfile } from "@/lib/storage";
import { isJobInTrack } from "@/services/jobs/track_matcher";
import {
  hasClosedPhrase,
  isJunkTitle,
  isPostedWithinWindow,
  matchesCountry,
  parseDeadlineFromText,
} from "@/services/jobs/listing_rules";
import { isBlockedJob } from "@/services/jobs/blocked_jobs";
import { computeJobMatch } from "@/services/ai/scorer";
import { decodeHtmlEntities } from "@/lib/utils";
import { DATE_RANGE_HOURS } from "@/lib/job-options";

/**
 * Server-side job search over the local job lake.
 *
 * Expensive per-job work (lower-cased search text, closed/junk detection, deadline parsing,
 * track membership, resume-specific scores) is computed once per data version and cached,
 * so filtering and paging 1,000+ jobs takes a few milliseconds. Only one page of slim
 * list items is sent to the browser.
 */

interface IndexedJob {
  job: Job;
  searchText: string;
  postedMs: number | null;
  /** Static part of "is this listable": closed/junk/blocked/expired-by-deadline. Age is checked per query. */
  staticallyListable: boolean;
  deadlineMs: number | null;
  snippet: string;
}

interface JobIndex {
  version: number;
  jobs: IndexedJob[];
  byId: Map<string, IndexedJob>;
  lastDiscoveredAt: string | null;
}

let indexCache: JobIndex | null = null;
const trackCache = new Map<string, Set<string>>();
const resumeScoreCache = new Map<string, Map<string, JobMatchResult>>();

const MAX_PAGE_SIZE = 60;
const SNIPPET_LENGTH = 240;

function buildIndex(): JobIndex {
  const snapshot = getJobsSnapshot();
  if (indexCache && indexCache.version === snapshot.version) return indexCache;

  // Invalidate everything derived from the previous version.
  trackCache.clear();
  resumeScoreCache.clear();

  const jobs: IndexedJob[] = [];
  const byId = new Map<string, IndexedJob>();
  let lastDiscovered = 0;

  for (const job of snapshot.value) {
    if (!job || !job.id || byId.has(job.id)) continue;
    const description = decodeHtmlEntities(job.description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/[ 	]+/g, " ");
    const title = decodeHtmlEntities(job.title || "");
    const lowerFull = `${title} ${job.company || ""} ${description}`.toLowerCase();
    const deadlineMs = job.deadline ? new Date(job.deadline).getTime() : parseDeadlineFromText(lowerFull);
    const postedMs = job.postedAt ? new Date(job.postedAt).getTime() : NaN;

    const entry: IndexedJob = {
      job,
      searchText: [
        title,
        job.company,
        job.location,
        job.country,
        description,
        ...(job.requiredSkills || []),
        ...(job.preferredSkills || []),
      ]
        .join(" ")
        .toLowerCase(),
      postedMs: Number.isNaN(postedMs) ? null : postedMs,
      staticallyListable:
        job.status !== "CLOSED" &&
        job.status !== "EXPIRED" &&
        !isJunkTitle(title) &&
        !hasClosedPhrase(lowerFull) &&
        !isBlockedJob({ ...job, title, company: decodeHtmlEntities(job.company || ""), description }),
      deadlineMs: deadlineMs && !Number.isNaN(deadlineMs) ? deadlineMs : null,
      snippet: description.replace(/\s+/g, " ").slice(0, SNIPPET_LENGTH),
    };
    jobs.push(entry);
    byId.set(job.id, entry);

    const discoveredMs = job.discoveredAt ? new Date(job.discoveredAt).getTime() : 0;
    if (discoveredMs > lastDiscovered) lastDiscovered = discoveredMs;
  }

  indexCache = {
    version: snapshot.version,
    jobs,
    byId,
    lastDiscoveredAt: lastDiscovered ? new Date(lastDiscovered).toISOString() : null,
  };
  return indexCache;
}

function isActive(entry: IndexedJob, now: number): boolean {
  if (!entry.staticallyListable) return false;
  if (entry.deadlineMs && entry.deadlineMs < now) return false;
  return isPostedWithinWindow(entry.job.postedAt, now);
}

function trackMembers(index: JobIndex, track: string, profile: UserProfile): Set<string> {
  const key = `${index.version}:${track}:${profile.updatedAt}`;
  const cached = trackCache.get(key);
  if (cached) return cached;
  const members = new Set<string>();
  for (const entry of index.jobs) {
    if (isJobInTrack(entry.job, track, profile)) members.add(entry.job.id);
  }
  trackCache.set(key, members);
  return members;
}

async function resumeScores(
  index: JobIndex,
  resumeId: string,
  profile: UserProfile
): Promise<Map<string, JobMatchResult>> {
  const key = `${index.version}:${resumeId}:${profile.updatedAt}`;
  const cached = resumeScoreCache.get(key);
  if (cached) return cached;
  const scores = new Map<string, JobMatchResult>();
  for (const entry of index.jobs) {
    scores.set(entry.job.id, await computeJobMatch(entry.job, profile, { resumeId, useAI: false }));
  }
  resumeScoreCache.set(key, scores);
  return scores;
}

type Dimension = "remoteType" | "seniority" | "source" | "dateRange";

interface NormalizedQuery {
  q: string;
  category: string;
  countries: string[];
  remoteType: string;
  seniority: string;
  source: string;
  minMatch: number;
  dateRange: string;
  sort: string;
  resumeId: string;
  page: number;
  pageSize: number;
}

function normalizeQuery(params: JobQueryParams): NormalizedQuery {
  const countries = (params.countries || "all")
    .split(",")
    .map((c) => c.trim().toLowerCase().replace(/-/g, " "))
    .filter((c) => c && c !== "all");
  return {
    q: (params.q || "").trim().toLowerCase(),
    category: (params.category || "all").toString().toLowerCase(),
    countries,
    remoteType: (params.remoteType || "all").toLowerCase(),
    seniority: (params.seniority || "all").toLowerCase(),
    source: params.source || "all",
    minMatch: Math.max(0, Number(params.minMatch) || 0),
    dateRange: params.dateRange || "all",
    sort: params.sort || "newest",
    resumeId: params.resumeId && params.resumeId !== "active" ? params.resumeId : "",
    page: Math.max(1, Math.floor(Number(params.page) || 1)),
    pageSize: Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(params.pageSize) || 24))),
  };
}

function inDateRange(entry: IndexedJob, range: string, now: number): boolean {
  if (range === "all") return true;
  const hours = DATE_RANGE_HOURS[range];
  if (!hours || entry.postedMs === null) return false;
  return now - entry.postedMs <= hours * 3600 * 1000;
}

function countBy(values: string[]): FacetCount[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
}

export async function queryJobs(params: JobQueryParams): Promise<JobListResponse> {
  const query = normalizeQuery(params);
  const index = buildIndex();
  const now = Date.now();
  const profile = await getStoredProfile();
  const saved = getSavedEntriesSnapshot().value;

  const active = index.jobs.filter((e) => isActive(e, now));
  const track = query.category !== "all" ? trackMembers(index, query.category, profile) : null;
  const scores = query.resumeId ? await resumeScores(index, query.resumeId, profile) : null;
  const matchOf = (e: IndexedJob) => (scores ? scores.get(e.job.id) : e.job.match) || null;

  // Filters shared by every facet, then the per-dimension filters, so each facet can show
  // counts as if its own filter were not applied.
  const base = active.filter((e) => {
    if (track && !track.has(e.job.id)) return false;
    if (query.q && !e.searchText.includes(query.q)) return false;
    if (query.countries.length > 0 && !query.countries.some((c) => matchesCountry(c, e.job))) return false;
    if (query.minMatch > 0 && (matchOf(e)?.overallScore || 0) < query.minMatch) return false;
    return true;
  });

  const passes = (e: IndexedJob, skip?: Dimension) =>
    (skip === "remoteType" || query.remoteType === "all" || (e.job.remoteType || "").toLowerCase() === query.remoteType) &&
    (skip === "seniority" || query.seniority === "all" || (e.job.seniorityLevel || "").toLowerCase() === query.seniority) &&
    (skip === "source" || query.source === "all" || e.job.sourceName === query.source) &&
    (skip === "dateRange" || inDateRange(e, query.dateRange, now));

  const filtered = base.filter((e) => passes(e));

  const facets: JobFacets = {
    remoteType: countBy(base.filter((e) => passes(e, "remoteType")).map((e) => (e.job.remoteType || "unknown").toLowerCase())),
    seniority: countBy(base.filter((e) => passes(e, "seniority")).map((e) => (e.job.seniorityLevel || "unspecified").toLowerCase())),
    source: countBy(base.filter((e) => passes(e, "source")).map((e) => e.job.sourceName || "Other")).slice(0, 20),
    dateRange: (() => {
      const pool = base.filter((e) => passes(e, "dateRange"));
      return ["24h", "3d", "7d", "30d"].map((r) => ({ value: r, count: pool.filter((e) => inDateRange(e, r, now)).length }));
    })(),
  };

  const time = (e: IndexedJob) => e.postedMs ?? -Infinity;
  filtered.sort((a, b) => {
    if (query.sort === "best_match") {
      const diff = (matchOf(b)?.overallScore || 0) - (matchOf(a)?.overallScore || 0);
      if (Math.abs(diff) >= 1) return diff;
    } else if (query.sort === "highest_salary") {
      const diff = (b.job.salaryMax || b.job.salaryMin || 0) - (a.job.salaryMax || a.job.salaryMin || 0);
      if (diff !== 0) return diff;
    }
    return time(b) - time(a);
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.pageSize;

  const items: JobListItem[] = filtered.slice(start, start + query.pageSize).map((e) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { description, descriptionHtml, allSources, ...rest } = e.job;
    return {
      ...rest,
      title: decodeHtmlEntities(rest.title),
      company: decodeHtmlEntities(rest.company),
      match: matchOf(e),
      snippet: e.snippet,
      sourceCount: allSources?.length || 1,
      savedStatus: saved[e.job.id]?.status || null,
      savedNotes: saved[e.job.id]?.notes || null,
    };
  });

  return {
    items,
    page,
    pageSize: query.pageSize,
    total,
    totalPages,
    allTotal: active.length,
    facets,
    lastDiscoveredAt: index.lastDiscoveredAt,
  };
}

/** Full job with saved status, for the details view. */
export async function getJobById(id: string): Promise<Job | null> {
  const index = buildIndex();
  const entry = index.byId.get(id);
  if (!entry) return null;
  const saved = getSavedEntriesSnapshot().value;
  let match = entry.job.match || null;
  if (!match) {
    const profile = await getStoredProfile();
    match = await computeJobMatch(entry.job, profile);
  }
  return {
    ...entry.job,
    title: decodeHtmlEntities(entry.job.title),
    company: decodeHtmlEntities(entry.job.company),
    match,
    savedStatus: saved[id]?.status || null,
    savedNotes: saved[id]?.notes || null,
  };
}

/** Jobs by id (missing ids are skipped), for the application tracker. */
export function getJobsByIds(ids: string[]): Job[] {
  const index = buildIndex();
  return ids.map((id) => index.byId.get(id)?.job).filter((j): j is Job => Boolean(j));
}
