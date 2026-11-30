"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Check,
  Compass,
  LayoutGrid,
  List,
  Loader2,
  Radar,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { JobListItem, JobListResponse, SavedStatus } from "@/types/job";
import { UserProfile } from "@/types/profile";
import { JobListCard, JobListCardSkeleton } from "@/components/jobs/job-list-card";
import { JobDetails } from "@/components/jobs/job-details";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Input, PageHeader, Segmented, Select } from "@/components/ui/primitives";
import { Popover, Sheet } from "@/components/ui/overlay";
import { Pagination } from "@/components/ui/pagination";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced";
import { useSaveJob } from "@/hooks/use-job-actions";
import {
  DATE_RANGES,
  JOB_SORTS,
  JOB_TRACKS,
  LOCATION_OPTIONS,
  MIN_MATCH_OPTIONS,
  PAGE_SIZES,
  REMOTE_TYPES,
  SENIORITY_LEVELS,
  labelFor,
} from "@/lib/job-options";
import { capitalize, postedLabel } from "@/lib/job-format";
import { cn } from "@/lib/utils";

const DEFAULTS = {
  q: "",
  track: "my_skills",
  loc: "",
  remote: "all",
  seniority: "all",
  posted: "all",
  minMatch: 0,
  source: "all",
  sort: "newest",
  resume: "active",
  page: 1,
  size: 24,
  view: "grid",
  job: "",
};

interface DiscoveryState {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  result: { newCount: number; totalInTrack: number; sources: string[]; sourceBreakdown: Record<string, number> } | null;
  error: string | null;
}

function elapsed(fromIso: string | null, now: number) {
  if (!fromIso) return "";
  const s = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

function buildParams(s: typeof DEFAULTS, q: string) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (s.track !== "all") p.set("category", s.track);
  p.set("countries", s.loc || "all");
  if (s.remote !== "all") p.set("remoteType", s.remote);
  if (s.seniority !== "all") p.set("seniority", s.seniority);
  if (s.posted !== "all") p.set("dateRange", s.posted);
  if (s.minMatch > 0) p.set("minMatch", String(s.minMatch));
  if (s.source !== "all") p.set("source", s.source);
  if (s.resume !== "active") p.set("resumeId", s.resume);
  p.set("sort", s.sort);
  p.set("page", String(s.page));
  p.set("pageSize", String(s.size));
  return p.toString();
}

async function fetchJobs(qs: string): Promise<JobListResponse> {
  const res = await fetch(`/api/jobs?${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load jobs");
  return data;
}

function FacetOption({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
        active ? "bg-accent/12 text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
      )}
    >
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "flex h-4 w-4 items-center justify-center rounded border",
            active ? "border-accent bg-accent text-accent-fg" : "border-line-strong"
          )}
        >
          {active && <Check className="h-3 w-3" />}
        </span>
        {label}
      </span>
      {count !== undefined && <span className="text-xs tabular-nums text-fg-subtle">{count}</span>}
    </button>
  );
}

function DiscoverView() {
  const queryClient = useQueryClient();
  const [state, setState, resetState] = useUrlState(DEFAULTS);
  const [searchInput, setSearchInput] = useState(state.q);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const resultsTopRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const saveJob = useSaveJob();

  // Search box → URL (debounced). Resets to page 1.
  useEffect(() => {
    if (debouncedSearch !== state.q) setState({ q: debouncedSearch, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // "/" focuses the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const qs = useMemo(() => buildParams(state, state.q), [state]);
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["jobs", qs],
    queryFn: () => fetchJobs(qs),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  // Prefetch the next page so paging feels instant.
  useEffect(() => {
    if (!data || state.page >= data.totalPages) return;
    const nextQs = buildParams({ ...state, page: state.page + 1 }, state.q);
    void queryClient.prefetchQuery({ queryKey: ["jobs", nextQs], queryFn: () => fetchJobs(nextQs), staleTime: 30_000 });
  }, [data, state, queryClient]);

  const { data: profileData } = useQuery<{ profile: UserProfile }>({
    queryKey: ["profile"],
    queryFn: async () => (await fetch("/api/profile")).json(),
    staleTime: 60_000,
  });
  const resumes = profileData?.profile?.resumes || [];

  // ---- Background discovery scan -------------------------------------------------------
  const { data: discovery } = useQuery<DiscoveryState>({
    queryKey: ["discovery"],
    queryFn: async () => (await fetch("/api/jobs/discover")).json(),
    refetchInterval: (q) => (q.state.data?.running ? 3000 : false),
  });
  const wasRunning = useRef(false);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    if (discovery?.running) {
      wasRunning.current = true;
      const t = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(t);
    }
    if (wasRunning.current && discovery && !discovery.running) {
      wasRunning.current = false;
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      if (discovery.error) toast.error(`Scan failed: ${discovery.error}`);
      else toast.success(`Scan complete: ${discovery.result?.newCount ?? 0} new jobs added`);
      setShowResult(true);
    }
  }, [discovery, queryClient]);

  const startScan = useMutation({
    mutationFn: async () => {
      const countries = state.loc
        ? state.loc.split(",").map((id) => labelFor(LOCATION_OPTIONS, id))
        : ["Bangladesh", "Worldwide"];
      const res = await fetch("/api/jobs/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countries, category: state.track, query: state.q || undefined }),
      });
      return res.json();
    },
    onSuccess: (res) => {
      if (!res.started) toast("A scan is already running");
      setShowResult(false);
      queryClient.setQueryData(["discovery"], res);
      queryClient.invalidateQueries({ queryKey: ["discovery"] });
    },
    onError: () => toast.error("Could not start the scan"),
  });

  // ---- Handlers -------------------------------------------------------------------------
  const update = useCallback(
    (patch: Partial<typeof DEFAULTS>) => setState({ ...patch, page: patch.page ?? 1 }),
    [setState]
  );

  const goToPage = (page: number) => {
    setState({ page });
    resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openJob = useCallback((job: JobListItem) => setState({ job: job.id }, { push: true }), [setState]);
  const closeJob = useCallback(() => setState({ job: "" }), [setState]);
  const toggleSave = useCallback(
    (job: JobListItem, next: SavedStatus | null) => saveJob.mutate({ jobId: job.id, status: next }),
    [saveJob]
  );

  const selectedLocations = state.loc ? state.loc.split(",") : [];
  const toggleLocation = (id: string) => {
    const set = new Set(selectedLocations);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    update({ loc: [...set].join(",") });
  };

  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (state.q) activeChips.push({ key: "q", label: `“${state.q}”`, clear: () => { setSearchInput(""); update({ q: "" }); } });
  selectedLocations.forEach((id) =>
    activeChips.push({ key: `loc-${id}`, label: labelFor(LOCATION_OPTIONS, id), clear: () => toggleLocation(id) })
  );
  if (state.remote !== "all") activeChips.push({ key: "remote", label: labelFor(REMOTE_TYPES, state.remote), clear: () => update({ remote: "all" }) });
  if (state.seniority !== "all") activeChips.push({ key: "sen", label: labelFor(SENIORITY_LEVELS, state.seniority), clear: () => update({ seniority: "all" }) });
  if (state.posted !== "all") activeChips.push({ key: "posted", label: labelFor(DATE_RANGES, state.posted), clear: () => update({ posted: "all" }) });
  if (state.minMatch > 0) activeChips.push({ key: "match", label: `${state.minMatch}%+ match`, clear: () => update({ minMatch: 0 }) });
  if (state.source !== "all") activeChips.push({ key: "source", label: state.source, clear: () => update({ source: "all" }) });
  if (state.resume !== "active") {
    const r = resumes.find((x) => x.id === state.resume);
    activeChips.push({ key: "resume", label: `Scored vs ${r?.label || "resume"}`, clear: () => update({ resume: "active" }) });
  }
  const panelFilterCount = [state.remote !== "all", state.seniority !== "all", state.minMatch > 0, state.source !== "all", state.resume !== "active"].filter(Boolean).length;

  const clearAll = () => {
    setSearchInput("");
    resetState(["view", "size", "track", "sort"]);
  };

  const facetCount = (list: { value: string; count: number }[] | undefined, value: string) =>
    list?.find((f) => f.value === value)?.count ?? 0;

  const items = data?.items || [];
  const lastScan = data?.lastDiscoveredAt ? postedLabel(data.lastDiscoveredAt).label : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Discover jobs"
        description={
          data ? (
            <>
              {data.allTotal.toLocaleString()} active roles in your database
              {lastScan && <> · last new job found {lastScan}</>}
            </>
          ) : (
            "Search every job collected from LinkedIn, remote boards, ATS feeds and Bangladesh portals."
          )
        }
        actions={
          <>
            {resumes.length > 1 && (
              <Select
                value={state.resume}
                onChange={(e) => update({ resume: e.target.value })}
                aria-label="Score jobs against resume"
                className="w-52"
              >
                <option value="active">Score vs active resume</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    Score vs {r.label}
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant="primary"
              onClick={() => startScan.mutate()}
              loading={startScan.isPending}
              disabled={discovery?.running}
            >
              {discovery?.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
              {discovery?.running ? "Scanning…" : "Scan for new jobs"}
            </Button>
          </>
        }
      />

      {/* Scan status */}
      {discovery?.running && (
        <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/8 p-4 animate-fade-in">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-accent" />
          <div className="min-w-0 text-sm">
            <p className="font-medium text-fg">
              Scanning LinkedIn, remote job boards, company ATS feeds and Bangladesh portals…{" "}
              <span className="tabular-nums text-fg-muted">{elapsed(discovery.startedAt, now)}</span>
            </p>
            <p className="mt-0.5 text-fg-muted">
              A full scan usually takes 1–5 minutes. You can keep browsing or leave this page; new jobs are merged
              into the database automatically.
            </p>
          </div>
        </div>
      )}
      {showResult && discovery && !discovery.running && (discovery.result || discovery.error) && (
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border p-4 animate-fade-in",
            discovery.error ? "border-danger/30 bg-danger/8" : "border-success/30 bg-success/8"
          )}
        >
          <div className="min-w-0 flex-1 text-sm">
            {discovery.error ? (
              <p className="font-medium text-fg">The scan failed: {discovery.error}</p>
            ) : (
              <>
                <p className="font-medium text-fg">
                  Scan complete · {discovery.result!.newCount} new jobs added ({discovery.result!.totalInTrack} in this track)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(discovery.result!.sourceBreakdown)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 12)
                    .map(([src, n]) => (
                      <Badge key={src}>
                        {src} · {n}
                      </Badge>
                    ))}
                </div>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowResult(false)}
            className="rounded-md p-1 text-fg-muted hover:bg-surface-2"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="z-20 -mx-4 space-y-3 border-b border-line bg-canvas/90 md:sticky md:top-14 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
            <Input
              ref={searchRef}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, company, skill or keyword"
              className="pl-9 pr-16"
              aria-label="Search jobs"
            />
            {isFetching && !isLoading ? (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-fg-subtle" />
            ) : searchInput ? (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 text-[11px] text-fg-subtle sm:block">
                press /
              </span>
            )}
          </div>
          <Select value={state.track} onChange={(e) => update({ track: e.target.value })} aria-label="Role track" className="w-full sm:w-52">
            {JOB_TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
          <Select value={state.posted} onChange={(e) => update({ posted: e.target.value })} aria-label="Posted within" className="w-[calc(50%-4px)] sm:w-40">
            {DATE_RANGES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
                {d.id !== "all" && data ? ` (${facetCount(data.facets.dateRange, d.id)})` : ""}
              </option>
            ))}
          </Select>
          <Select value={state.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort" className="w-[calc(50%-4px)] sm:w-40">
            {JOB_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
          <Button onClick={() => setFiltersOpen(true)} aria-label="More filters">
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {panelFilterCount > 0 && (
              <span className="rounded bg-accent px-1.5 text-[11px] font-semibold text-accent-fg">{panelFilterCount}</span>
            )}
          </Button>
          <Segmented
            value={state.view as "grid" | "list"}
            onChange={(v) => setState({ view: v })}
            options={[
              { id: "grid", label: <LayoutGrid className="h-4 w-4" />, title: "Grid view" },
              { id: "list", label: <List className="h-4 w-4" />, title: "List view" },
            ]}
            size="sm"
            className="hidden sm:inline-flex"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => update({ loc: "" })}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              selectedLocations.length === 0 ? "border-accent bg-accent/12 text-fg" : "border-line text-fg-muted hover:text-fg"
            )}
          >
            All locations
          </button>
          {LOCATION_OPTIONS.slice(0, 2).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => toggleLocation(l.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                selectedLocations.includes(l.id) ? "border-accent bg-accent/12 text-fg" : "border-line text-fg-muted hover:text-fg"
              )}
            >
              {l.label}
            </button>
          ))}
          <Popover
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                className="rounded-full border border-line px-3 py-1 text-xs font-medium text-fg-muted hover:text-fg"
              >
                More countries
                {selectedLocations.filter((l) => l !== "bangladesh" && l !== "worldwide").length > 0 &&
                  ` (${selectedLocations.filter((l) => l !== "bangladesh" && l !== "worldwide").length})`}
              </button>
            )}
            className="max-h-80 w-60 overflow-y-auto"
          >
            {LOCATION_OPTIONS.slice(2).map((l) => (
              <FacetOption
                key={l.id}
                active={selectedLocations.includes(l.id)}
                label={l.label}
                onClick={() => toggleLocation(l.id)}
              />
            ))}
          </Popover>

          {activeChips.filter((c) => !c.key.startsWith("loc-")).map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1 rounded-full bg-surface-3 py-1 pl-3 pr-1.5 text-xs text-fg"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.clear}
                className="rounded-full p-0.5 text-fg-subtle hover:bg-surface-2 hover:text-fg"
                aria-label={`Remove ${chip.label}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {activeChips.length > 0 && (
            <button type="button" onClick={clearAll} className="ml-1 text-xs font-medium text-accent hover:underline">
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div ref={resultsTopRef} className="scroll-mt-40" />
      {isError ? (
        <EmptyState
          icon={<X className="h-5 w-5" />}
          title="Could not load jobs"
          description={error instanceof Error ? error.message : "Unknown error"}
          action={<Button onClick={() => refetch()}>Try again</Button>}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 9 }, (_, i) => (
            <JobListCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length === 0 ? (
        data?.allTotal === 0 ? (
          <EmptyState
            icon={<Compass className="h-5 w-5" />}
            title="Your job database is empty"
            description="Run a scan to collect jobs from LinkedIn, remote job boards, company career pages and Bangladesh portals."
            action={
              <Button variant="primary" onClick={() => startScan.mutate()} disabled={discovery?.running}>
                <Radar className="h-4 w-4" /> Scan for jobs
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No jobs match these filters"
            description="Try a broader track, another location or a shorter search."
            action={
              <>
                <Button onClick={clearAll}>
                  <RotateCcw className="h-4 w-4" /> Clear filters
                </Button>
                {state.track !== "all" && <Button onClick={() => update({ track: "all" })}>Show all tech roles</Button>}
              </>
            }
          />
        )
      ) : (
        <div className={cn("space-y-4 transition-opacity", isFetching && "opacity-70")}>
          <Pagination
            page={data!.page}
            totalPages={data!.totalPages}
            total={data!.total}
            pageSize={data!.pageSize}
            onPageChange={goToPage}
            itemLabel="jobs"
            compact
          />
          <div className={cn(state.view === "list" ? "flex flex-col gap-2" : "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3")}>
            {items.map((job) => (
              <JobListCard
                key={job.id}
                job={job}
                onOpen={openJob}
                onToggleSave={toggleSave}
                layout={state.view === "list" ? "list" : "grid"}
              />
            ))}
          </div>
          <div className="border-t border-line pt-4">
            <Pagination
              page={data!.page}
              totalPages={data!.totalPages}
              total={data!.total}
              pageSize={data!.pageSize}
              pageSizes={PAGE_SIZES}
              onPageSizeChange={(size) => update({ size })}
              onPageChange={goToPage}
              itemLabel="jobs"
            />
          </div>
        </div>
      )}

      {/* Filters panel */}
      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        description={data ? `${data.total.toLocaleString()} jobs match` : undefined}
        widthClass="max-w-sm"
        footer={
          <div className="flex items-center justify-between">
            <Button variant="ghost" onClick={clearAll}>
              Reset all
            </Button>
            <Button variant="primary" onClick={() => setFiltersOpen(false)}>
              Show {data ? data.total.toLocaleString() : ""} jobs
            </Button>
          </div>
        }
      >
        <div className="space-y-6 p-5">
          <section>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Work type</h4>
            <FacetOption active={state.remote === "all"} label="Any" onClick={() => update({ remote: "all" })} />
            {REMOTE_TYPES.map((r) => (
              <FacetOption
                key={r.id}
                active={state.remote === r.id}
                label={r.label}
                count={facetCount(data?.facets.remoteType, r.id)}
                onClick={() => update({ remote: state.remote === r.id ? "all" : r.id })}
              />
            ))}
          </section>
          <section>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Seniority</h4>
            <FacetOption active={state.seniority === "all"} label="Any" onClick={() => update({ seniority: "all" })} />
            {SENIORITY_LEVELS.map((s) => (
              <FacetOption
                key={s.id}
                active={state.seniority === s.id}
                label={s.label}
                count={facetCount(data?.facets.seniority, s.id)}
                onClick={() => update({ seniority: state.seniority === s.id ? "all" : s.id })}
              />
            ))}
          </section>
          <section>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Minimum match</h4>
            <Segmented
              value={String(state.minMatch)}
              onChange={(v) => update({ minMatch: Number(v) })}
              options={MIN_MATCH_OPTIONS.map((m) => ({ id: String(m.id), label: m.label }))}
              size="sm"
            />
          </section>
          {resumes.length > 0 && (
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Score against</h4>
              <Select value={state.resume} onChange={(e) => update({ resume: e.target.value })}>
                <option value="active">Active resume / profile</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </section>
          )}
          <section>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">Source</h4>
            <FacetOption active={state.source === "all"} label="All sources" onClick={() => update({ source: "all" })} />
            {(data?.facets.source || []).map((s) => (
              <FacetOption
                key={s.value}
                active={state.source === s.value}
                label={capitalize(s.value)}
                count={s.count}
                onClick={() => update({ source: state.source === s.value ? "all" : s.value })}
              />
            ))}
          </section>
        </div>
      </Sheet>

      <JobDetails jobId={state.job || null} onClose={closeJob} />
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <JobListCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <DiscoverView />
    </Suspense>
  );
}
