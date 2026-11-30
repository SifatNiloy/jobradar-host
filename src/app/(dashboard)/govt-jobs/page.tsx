"use client";

import { Suspense, useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Landmark, RefreshCw, Search, X } from "lucide-react";
import { BdGovtJob } from "@/types/bd_govt_job";
import { BdGovtJobCard } from "@/components/bd_govt/bd_govt_job_card";
import { BdGovtJobModal } from "@/components/bd_govt/bd_govt_job_modal";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Input, PageHeader, Segmented, Select, Skeleton } from "@/components/ui/primitives";
import { Pagination } from "@/components/ui/pagination";
import { useUrlState } from "@/hooks/use-url-state";
import { useDebouncedValue } from "@/hooks/use-debounced";
import { cn } from "@/lib/utils";

type GovtJob = BdGovtJob & { daysRemaining: number };

interface GovtResponse {
  jobs: GovtJob[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats: {
    totalCirculars: number;
    open: number;
    endingSoon: number;
    expired: number;
    govtMinistries: number;
    govtBanks: number;
    privateBanks: number;
    autonomous: number;
    totalVacancies: number;
  };
}

const DEFAULTS = { q: "", sector: "all", status: "open", sort: "deadline_asc", page: 1 };
const PAGE_SIZE = 12;

const SECTORS = [
  { id: "all", label: "All sectors", stat: "open" },
  { id: "govt", label: "Ministries & BPSC", stat: "govtMinistries" },
  { id: "govt_bank", label: "Government banks", stat: "govtBanks" },
  { id: "private_bank", label: "Private banks", stat: "privateBanks" },
  { id: "autonomous", label: "Autonomous bodies", stat: "autonomous" },
] as const;

function GovtJobsView() {
  const queryClient = useQueryClient();
  const [state, setState] = useUrlState(DEFAULTS);
  const [search, setSearch] = useState(state.q);
  const debounced = useDebouncedValue(search.trim(), 300);
  const [selected, setSelected] = useState<GovtJob | null>(null);

  useEffect(() => {
    if (debounced !== state.q) setState({ q: debounced, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const params = new URLSearchParams({
    sector: state.sector,
    status: state.status,
    sort: state.sort,
    page: String(state.page),
    pageSize: String(PAGE_SIZE),
  });
  if (state.q) params.set("q", state.q);

  const { data, isLoading, isFetching } = useQuery<GovtResponse>({
    queryKey: ["bd-govt-jobs", params.toString()],
    queryFn: async () => {
      const res = await fetch(`/api/bd-govt-jobs?${params}`);
      if (!res.ok) throw new Error("Failed to load circulars");
      return res.json();
    },
    placeholderData: keepPreviousData,
  });

  const scan = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/bd-govt-jobs/scan", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Scan failed");
      return body as { newCount: number; totalCount: number };
    },
    onSuccess: (r) => {
      toast.success(`Scan complete: ${r.newCount} new circular${r.newCount === 1 ? "" : "s"}`);
      queryClient.invalidateQueries({ queryKey: ["bd-govt-jobs"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Scan failed"),
  });

  const stats = data?.stats;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
      <PageHeader
        title="Government & bank jobs"
        description="Circulars from Bangladesh ministries, BPSC, Bangladesh Bank / BSCS and commercial banks, with deadlines tracked for you."
        actions={
          <Button variant="primary" onClick={() => scan.mutate()} loading={scan.isPending}>
            {!scan.isPending && <RefreshCw className="h-4 w-4" />}
            {scan.isPending ? "Scanning portals…" : "Scan live circulars"}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Open circulars", value: stats?.open, tone: "text-fg" },
          { label: "Closing within 7 days", value: stats?.endingSoon, tone: "text-warning" },
          { label: "Open vacancies", value: stats?.totalVacancies, tone: "text-success" },
          { label: "Expired (kept 30 days)", value: stats?.expired, tone: "text-fg-subtle" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className={cn("text-2xl font-semibold tabular-nums", s.tone)}>
              {s.value === undefined ? <Skeleton className="h-7 w-12" /> : s.value.toLocaleString()}
            </div>
            <div className="mt-0.5 text-xs text-fg-muted">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {SECTORS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setState({ sector: s.id, page: 1 })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                state.sector === s.id ? "border-accent bg-accent/12 text-fg" : "border-line text-fg-muted hover:text-fg"
              )}
            >
              {s.label}
              {stats && <span className="ml-1.5 tabular-nums text-fg-subtle">{stats[s.stat]}</span>}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search post, organization, education requirement…"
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
          <Segmented
            value={state.status as "open" | "closing" | "expired" | "all"}
            onChange={(v) => setState({ status: v, page: 1 })}
            options={[
              { id: "open", label: "Open" },
              { id: "closing", label: "Closing soon" },
              { id: "expired", label: "Expired" },
              { id: "all", label: "All" },
            ]}
            size="sm"
          />
          <Select value={state.sort} onChange={(e) => setState({ sort: e.target.value, page: 1 })} className="md:w-48">
            <option value="deadline_asc">Deadline: soonest first</option>
            <option value="newest">Newest published</option>
            <option value="vacancies">Most vacancies</option>
          </Select>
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
            icon={<Landmark className="h-5 w-5" />}
            title={stats?.totalCirculars === 0 ? "No circulars collected yet" : "No circulars match"}
            description={
              stats?.totalCirculars === 0
                ? "Run a scan to collect live circulars from Teletalk, Bangladesh Bank eRecruitment, BPSC and bank career pages."
                : "Try another sector, status or search term."
            }
            action={
              stats?.totalCirculars === 0 ? (
                <Button variant="primary" onClick={() => scan.mutate()} loading={scan.isPending}>
                  Scan live circulars
                </Button>
              ) : (
                <Button onClick={() => { setSearch(""); setState({ ...DEFAULTS }); }}>Reset filters</Button>
              )
            }
          />
        </Card>
      ) : (
        <div className={cn("legacy-ui space-y-4 transition-opacity", isFetching && "opacity-70")}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.jobs.map((job) => (
              <BdGovtJobCard key={job.id} job={job} onSelect={(j) => setSelected(j as GovtJob)} />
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
              itemLabel="circulars"
            />
          </div>
        </div>
      )}

      {selected && <BdGovtJobModal job={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

export default function GovtJobsPage() {
  return (
    <Suspense fallback={null}>
      <GovtJobsView />
    </Suspense>
  );
}
