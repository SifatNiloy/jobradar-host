import { NextResponse } from "next/server";
import { spawn } from "child_process";
import path from "path";
import { DIRECT_RETENTION_DAYS, daysSince, getStoredDirectJobs, saveStoredDirectJobs } from "@/lib/direct_jobs_storage";
import { runExclusive } from "@/server/json-store";
import { DirectJob } from "@/types/direct_job";
import { sandboxed } from "@/server/sandbox";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function runScraper(): Promise<DirectJob[]> {
  const scriptPath = path.join(process.cwd(), "src", "services", "direct", "direct_scraper.py");
  return new Promise((resolve) => {
    const py = spawn("python", [scriptPath], { env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    let stdout = "";
    py.stdout.on("data", (d) => (stdout += d.toString("utf-8")));
    py.stderr.on("data", () => {});
    const timer = setTimeout(() => {
      try {
        py.kill();
      } catch {
        /* already exited */
      }
      resolve([]);
    }, 90_000);
    py.on("error", () => {
      clearTimeout(timer);
      resolve([]);
    });
    py.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 || !stdout.trim()) return resolve([]);
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(Array.isArray(parsed) ? parsed : []);
      } catch (e) {
        console.error("[direct-scan] could not parse scraper output", e);
        resolve([]);
      }
    });
  });
}

const keyOf = (j: DirectJob) => `${j.company?.toLowerCase().trim()}|${j.title?.toLowerCase().trim()}`;

/** POST /api/direct-jobs/scan — run the Python scraper and merge results into the store. */
async function POST_handler() {
  const result = await runExclusive("direct-scan", async () => {
    const scraped = await runScraper();
    const existing = await getStoredDirectJobs();

    const byUrl = new Map<string, DirectJob>();
    const byKey = new Map<string, DirectJob>();
    for (const job of existing) {
      if (job.sourceUrl) byUrl.set(job.sourceUrl, job);
      byKey.set(keyOf(job), job);
    }

    const fresh: DirectJob[] = [];
    let added = 0;
    let updated = 0;
    for (const job of scraped) {
      if (daysSince(job.postedDate, job.postedDaysAgo) > DIRECT_RETENTION_DAYS) continue;
      const prev = (job.sourceUrl && byUrl.get(job.sourceUrl)) || byKey.get(keyOf(job));
      if (prev) {
        Object.assign(prev, {
          ...job,
          id: prev.id,
          postedDate: job.postedDate || prev.postedDate,
          deadline: job.deadline || prev.deadline,
          postSnippet: job.postSnippet || prev.postSnippet,
          howToApply: job.howToApply || prev.howToApply,
          suitabilityScore: job.suitabilityScore || prev.suitabilityScore,
          suitabilityReason: job.suitabilityReason || prev.suitabilityReason,
        });
        updated++;
      } else {
        fresh.push(job);
        if (job.sourceUrl) byUrl.set(job.sourceUrl, job);
        byKey.set(keyOf(job), job);
        added++;
      }
    }

    const saved = await saveStoredDirectJobs([...fresh, ...existing]);
    return { scannedCount: scraped.length, addedCount: added, updatedCount: updated, totalCount: saved.length };
  });

  if (!result) {
    return NextResponse.json({ success: false, error: "A scan is already running" }, { status: 409 });
  }
  return NextResponse.json({ success: true, ...result });
}

export const POST = sandboxed(POST_handler);
