import fs from "fs";
import path from "path";

/**
 * Small persistence layer for the local JSON "database" in /data.
 *
 * - Reads are cached in memory and only re-parsed when the file's mtime/size changes,
 *   so a 5 MB jobs.json is parsed once instead of on every request.
 * - Writes are atomic (temp file + rename), so a crash mid-write never corrupts a file.
 * - `updateJson` performs read-modify-write synchronously, so two concurrent requests
 *   cannot interleave and lose each other's update.
 *
 * Values returned by `readJson` are shared with the cache: treat them as read-only.
 * Use `updateJson`/`writeJson` to change data.
 */

/** `JOBRADAR_DATA_DIR` points the app at another folder, e.g. to try changes on a copy of the data. */
export const DATA_DIR =
  process.env.JOBRADAR_DATA_DIR ||
  // Public demo (DEMO_MODE=1) serves the fictional sample data committed in /demo-data,
  // never the real /data folder.
  path.join(process.cwd(), process.env.DEMO_MODE === "1" ? "demo-data" : "data");

interface CacheEntry {
  mtimeMs: number;
  size: number;
  value: unknown;
  version: number;
}

const cache = new Map<string, CacheEntry>();
let versionCounter = 0;

export function dataFile(name: string): string {
  return path.join(DATA_DIR, name);
}

function ensureDir(file: string) {
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export interface Snapshot<T> {
  value: T;
  /** Changes whenever the underlying file content changes. Use it as a cache key for derived data. */
  version: number;
}

/** Read a JSON file through the cache. `fallback` is used when the file is missing or unparsable. */
export function readJson<T>(file: string, fallback: () => T): Snapshot<T> {
  let stat: fs.Stats | null = null;
  try {
    stat = fs.statSync(file);
  } catch {
    stat = null;
  }

  if (!stat) {
    const cached = cache.get(file);
    if (cached && cached.mtimeMs === -1) return { value: cached.value as T, version: cached.version };
    const value = fallback();
    const entry: CacheEntry = { mtimeMs: -1, size: -1, value, version: ++versionCounter };
    cache.set(file, entry);
    return { value, version: entry.version };
  }

  const cached = cache.get(file);
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return { value: cached.value as T, version: cached.version };
  }

  let value: T;
  try {
    value = JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    value = fallback();
  }
  const entry: CacheEntry = { mtimeMs: stat.mtimeMs, size: stat.size, value, version: ++versionCounter };
  cache.set(file, entry);
  return { value, version: entry.version };
}

function renameWithRetry(from: string, to: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      lastError = err;
      const code = (err as NodeJS.ErrnoException).code;
      // Windows can briefly lock a file (antivirus, editor preview). Retry a few times.
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") break;
      const until = Date.now() + 25 * (attempt + 1);
      while (Date.now() < until) {
        /* short synchronous back-off */
      }
    }
  }
  throw lastError;
}

/** Atomically write a JSON file and refresh the cache. */
export function writeJson<T>(file: string, value: T, options: { pretty?: boolean } = {}): Snapshot<T> {
  ensureDir(file);
  const body = options.pretty === false ? JSON.stringify(value) : JSON.stringify(value, null, 2);
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`;
  fs.writeFileSync(tmp, body, "utf8");
  try {
    renameWithRetry(tmp, file);
  } catch {
    // Last resort: write in place so data is not lost, then clean up the temp file.
    fs.writeFileSync(file, body, "utf8");
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
  }
  const stat = fs.statSync(file);
  const entry: CacheEntry = { mtimeMs: stat.mtimeMs, size: stat.size, value, version: ++versionCounter };
  cache.set(file, entry);
  return { value, version: entry.version };
}

/**
 * Synchronous read-modify-write. The mutator receives a private deep copy, so a thrown error
 * leaves both the cache and the file untouched.
 */
export function updateJson<T>(file: string, fallback: () => T, mutate: (draft: T) => T | void): T {
  const current = readJson(file, fallback).value;
  const draft = structuredClone(current);
  const result = mutate(draft);
  const next = (result === undefined ? draft : result) as T;
  writeJson(file, next);
  return next;
}

/** Deep copy of the current file content, for callers that need to mutate freely. */
export function readJsonCopy<T>(file: string, fallback: () => T): T {
  return structuredClone(readJson(file, fallback).value);
}

const runningTasks = new Map<string, Promise<unknown>>();

/**
 * Runs `task` unless a task with the same key is already running, in which case it returns
 * `null` immediately. Used to stop two long discovery scans from clobbering each other.
 */
export async function runExclusive<T>(key: string, task: () => Promise<T>): Promise<T | null> {
  if (runningTasks.has(key)) return null;
  const promise = task();
  runningTasks.set(key, promise);
  try {
    return await promise;
  } finally {
    runningTasks.delete(key);
  }
}

export function isTaskRunning(key: string): boolean {
  return runningTasks.has(key);
}
