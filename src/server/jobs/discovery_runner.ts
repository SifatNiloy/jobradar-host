import { getStoredJobs, getStoredProfile, saveStoredJobs } from "@/lib/storage";
import { runJobDiscovery } from "@/services/jobs/fetcher";
import { RoleCategory } from "@/types/job";

/**
 * Runs the multi-source discovery scan in the background of the server process.
 * The browser starts a scan with POST and polls GET for progress, so a scan keeps going
 * when the user navigates away or reloads, and two scans can never run at once.
 */

export interface DiscoveryRequest {
  countries: string[];
  category: RoleCategory | string;
  query?: string;
}

export interface DiscoveryResult {
  newCount: number;
  totalInTrack: number;
  sources: string[];
  sourceBreakdown: Record<string, number>;
}

export interface DiscoveryState {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  request: DiscoveryRequest | null;
  result: DiscoveryResult | null;
  error: string | null;
}

const globalState = globalThis as unknown as { __jobRadarDiscovery?: DiscoveryState };

function state(): DiscoveryState {
  globalState.__jobRadarDiscovery ||= {
    running: false,
    startedAt: null,
    finishedAt: null,
    request: null,
    result: null,
    error: null,
  };
  return globalState.__jobRadarDiscovery;
}

export function getDiscoveryState(): DiscoveryState {
  return { ...state() };
}

async function run(request: DiscoveryRequest) {
  const s = state();
  try {
    const profile = await getStoredProfile();
    const existingJobs = await getStoredJobs();
    const discovery = await runJobDiscovery({
      query: request.query,
      category: request.category as RoleCategory,
      track: request.category as RoleCategory,
      countries: request.countries,
      limitPerSource: 60,
      existingJobs,
      profile,
    });
    await saveStoredJobs(discovery.masterLake || discovery.jobs);
    s.result = {
      newCount: discovery.newDiscoveredCount ?? discovery.count,
      totalInTrack: discovery.jobs.length,
      sources: discovery.sources,
      sourceBreakdown: discovery.sourceBreakdown || {},
    };
    s.error = null;
  } catch (err) {
    console.error("[discovery] scan failed:", err);
    s.error = err instanceof Error ? err.message : "Discovery failed";
    s.result = null;
  } finally {
    s.running = false;
    s.finishedAt = new Date().toISOString();
  }
}

/** Starts a scan unless one is already running. Returns the current state either way. */
export function startDiscovery(request: DiscoveryRequest): { started: boolean; state: DiscoveryState } {
  const s = state();
  if (s.running) return { started: false, state: getDiscoveryState() };
  s.running = true;
  s.startedAt = new Date().toISOString();
  s.finishedAt = null;
  s.request = request;
  s.error = null;
  void run(request);
  return { started: true, state: getDiscoveryState() };
}
