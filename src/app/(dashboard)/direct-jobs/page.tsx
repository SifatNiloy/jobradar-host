"use client";

import { Suspense, useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Radio, RefreshCw, Search, X } from "lucide-react";
import { DirectJob } from "@/types/direct_job";
import { DirectJobCard } from "@/components/direct/direct_job_card";
import { DirectJobModal } from "@/components/direct/direct_job_modal";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Input, PageHeader, Select, Skeleton } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/pagination";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";

interface DirectResponse {
  jobs: DirectJob[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  storedTotal: number;
  inWindowTotal: number;
  facets: Record<"category" | "sourceType" | "teachingMedium" | "teachingLevel", Record<string, number>>;
}

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "it_software", label: "IT & software" },
  { id: "banking_finance", label: "Banking & finance" },
  { id: "teaching_academic", label: "Teaching & academia" },
  { id: "communication_pr", label: "Communications & PR" },
  { id: "research_science", label: "Research & science" },
  { id: "corporate_ops", label: "Corporate & ops" },
];

const SOURCES = [
  { id: "all", label: "All channels" },
  { id: "facebook_group", label: "Facebook groups" },
  { id: "facebook_page", label: "Facebook pages" },
  { id: "linkedin_post", label: "LinkedIn posts" },
  { id: "direct_portal", label: "Career portals" },
];

const MEDIUMS = [
  { id: "all", label: "Any medium" },
  { id: "bangla_medium", label: "Bangla medium" },
  { id: "english_medium", label: "English medium" },
  { id: "english_version", label: "English version" },
];

const LEVELS = [
  { id: "all", label: "Any level" },
  { id: "school", label: "School" },
  { id: "college", label: "College" },
  { id: "university", label: "University" },
  { id: "edtech", label: "EdTech" },
];

const WINDOWS = [1, 3, 5, 7, 14, 30];
const DEFAULTS = { q: "", category: "all", source: "all", medium: "all", level: "all", days: 5, sort: "suitability", page: 1 };
const PAGE_SIZE = 12;

function DirectJobsView() {
  const queryClient = useQueryClient();
  const [state, setState] = useUrlState(DEFAULTS);
  const [search, setSearch] = useState(state.q);
  const debounced = useDebouncedValue(search.trim(), 300);
  const [selected, setSelected] = useState<DirectJob | null>(null);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const params = new URLSearchParams({
    category: state.category,
    sourceType: state.source,
    teachingMedium: state.medium,
    teachingLevel: state.level,
    maxDaysAgo: String(state.days),
    sort: state.sort,
    page: String(state.page),
    pageSize: String(PAGE_SIZE),
  });
  if (state.q) params.set("q", state.q);

  const { data, isLoading, isFetching } = useQuery<DirectResponse>({
    queryKey: ["direct-jobs", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/direct-jobs?${params}`);
      if (!res.ok) throw new Error("Failed to load posts");
      return res.json();
    },
    placeholderData: keepPreviousData,
  });

  const scan = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/direct-jobs/scan", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Scan failed");
      return body as { scannedCount: number; addedCount: number; updatedCount: number };
    },
    onSuccess: (r) => {
      toast.success(`Scan complete: ${r.addedCount} new, ${r.updatedCount} updated (${r.scannedCount} checked)`);
      queryClient.invalidateQueries({ queryKey: ["direct-jobs"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Scan failed"),
  });

  const facet = (key: keyof DirectResponse["facets"], id: string) =>
    id === "all" ? data?.inWindowTotal : data?.facets[key]?.[id] || 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="BD direct radar"
        description="Hiring posts shared directly by Bangladeshi employers in Facebook groups, LinkedIn posts and career portals, often before they reach the big job boards."
        actions={
          <Button variant="primary" onClick={() => scan.mutate()} loading={scan.isPending}>
            {!scan.isPending && <RefreshCw className="h-4 w-4" />}
            {scan.isPending ? "Scanning…" : "Scan for new posts"}
          </Button>
        }
      />

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setState({ category: c.id, page: 1, ...(c.id !== "teaching_academic" ? { medium: "all", level: "all" } : {}) })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                state.category === c.id ? "border-accent bg-accent/12 text-fg" : "border-line text-fg-muted hover:text-fg"
              )}
            >
              {c.label}
              {data && <span className="ml-1.5 tabular-nums text-fg-subtle">{facet("category", c.id)}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search role, company, subject or how to apply…"
              className="pl-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select value={state.source} onChange={(e) => setState({ source: e.target.value, page: 1 })} className="sm:w-40">
              {SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select value={String(state.days)} onChange={(e) => setState({ days: Number(e.target.value), page: 1 })} className="sm:w-36">
              {WINDOWS.map((d) => (
                <option key={d} value={d}>
                  {d === 1 ? "Past 24 hours" : `Past ${d} days`}
                </option>
              ))}
            </Select>
            {state.category === "teaching_academic" && (
              <>
                <Select value={state.medium} onChange={(e) => setState({ medium: e.target.value, page: 1 })} className="sm:w-40">
                  {MEDIUMS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
                <Select value={state.level} onChange={(e) => setState({ level: e.target.value, page: 1 })} className="sm:w-36">
                  {LEVELS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </Select>
              </>
            )}
            <Select value={state.sort} onChange={(e) => setState({ sort: e.target.value, page: 1 })} className="sm:w-40">
              <option value="suitability">Best fit first</option>
              <option value="newest">Newest first</option>
            </Select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : !data || data.jobs.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Radio className="h-5 w-5" />}
            title={data?.storedTotal === 0 ? "No posts collected yet" : "No posts match"}
            description={
              data?.storedTotal === 0
                ? "Run a scan to collect hiring posts from Bangladeshi Facebook groups, LinkedIn and career portals."
                : `Nothing in the past ${state.days} day${state.days === 1 ? "" : "s"} for these filters. Try a wider time window.`
            }
            action={
              data?.storedTotal === 0 ? (
                <Button variant="primary" onClick={() => scan.mutate()} loading={scan.isPending}>
                  Scan for posts
                </Button>
              ) : (
                <Button onClick={() => setState({ days: 30, page: 1 })}>Show past 30 days</Button>
              )
            }
          />
        </Card>
      ) : (
        <div className={cn("legacy-ui space-y-4 transition-opacity", isFetching && "opacity-70")}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.jobs.map((job) => (
              <DirectJobCard key={job.id} job={job} onSelect={setSelected} />
            ))}
          </div>
          <div className="border-t border-line pt-4">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              pageSize={data.pageSize}
              onPageChange={(p) => {
                setState({ page: p });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              itemLabel="posts"
            />
          </div>
        </div>
      )}

      {selected && <DirectJobModal job={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

export default function DirectJobsPage() {
  return (
    <Suspense fallback={null}>
      <DirectJobsView />
    </Suspense>
  );
}
