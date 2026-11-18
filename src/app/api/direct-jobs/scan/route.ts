import { NextResponse } from "next/server";
import { spawn } from "child_process";
import path from "path";
import { getStoredDirectJobs, saveStoredDirectJobs } from "@/lib/direct_jobs_storage";
import { DirectJob } from "@/types/direct_job";

export async function POST() {
  try {
    const scriptPath = path.join(process.cwd(), "src", "services", "direct", "direct_scraper.py");

    const scrapedJobs: DirectJob[] = await new Promise((resolve) => {
      const py = spawn("python", [scriptPath], {
        env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      });

      let stdout = "";
      let stderr = "";

      py.stdout.on("data", (data) => {
        stdout += data.toString("utf-8");
      });

      py.stderr.on("data", (data) => {
        stderr += data.toString("utf-8");
      });

      // Allow up to 60 seconds for multi-track network scraping
      const timer = setTimeout(() => {
        try {
          py.kill();
        } catch {}
        resolve([]);
      }, 60000);

      py.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0 && stdout.trim()) {
          try {
            const parsed = JSON.parse(stdout.trim());
            if (Array.isArray(parsed)) {
              resolve(parsed);
              return;
            }
          } catch (e) {
            console.error("[DIRECT_JSON_PARSE_ERROR]", e);
          }
        }
        resolve([]);
      });
    });

    const existingJobs = await getStoredDirectJobs();
    
    // Map existing jobs by URL and normalized key for fast matching & in-place update
    const urlMap = new Map<string, number>();
    const titleCompMap = new Map<string, number>();

    existingJobs.forEach((job, index) => {
      if (job.sourceUrl) urlMap.set(job.sourceUrl, index);
      const key = `${job.company?.toLowerCase().trim()}-${job.title?.toLowerCase().trim()}`;
      titleCompMap.set(key, index);
    });

    let addedCount = 0;
    let updatedCount = 0;
    const merged = [...existingJobs];

    for (const job of scrapedJobs) {
      // Must be maximum 5 days old!
      if ((job.postedDaysAgo ?? 0) > 5) continue;

      const normKey = `${job.company?.toLowerCase().trim()}-${job.title?.toLowerCase().trim()}`;
      const existingIndex = (job.sourceUrl && urlMap.has(job.sourceUrl))
        ? urlMap.get(job.sourceUrl)!
        : (titleCompMap.has(normKey) ? titleCompMap.get(normKey)! : -1);

      if (existingIndex >= 0) {
        // Update existing opportunity with fresh details & recency
        const prev = merged[existingIndex];
        merged[existingIndex] = {
          ...prev,
          ...job,
          id: prev.id, // Preserve original ID
          postedDate: job.postedDate || prev.postedDate,
          postedAgo: job.postedAgo || prev.postedAgo,
          postedDaysAgo: job.postedDaysAgo ?? prev.postedDaysAgo,
          deadline: job.deadline || prev.deadline,
          postSnippet: job.postSnippet || prev.postSnippet,
          howToApply: job.howToApply || prev.howToApply,
          suitabilityScore: job.suitabilityScore || prev.suitabilityScore,
          suitabilityReason: job.suitabilityReason || prev.suitabilityReason,
        };
        updatedCount++;
      } else {
        // New opportunity discovered
        merged.unshift(job);
        addedCount++;
        if (job.sourceUrl) urlMap.set(job.sourceUrl, 0);
        titleCompMap.set(normKey, 0);
      }
    }

    // Strictly enforce maximum 5 days old rule across all stored jobs
    const strictlyFresh = merged.filter((j) => (j.postedDaysAgo ?? 0) <= 5);

    // Save updated opportunities to database
    await saveStoredDirectJobs(strictlyFresh);

    return NextResponse.json({
      success: true,
      scannedCount: scrapedJobs.length,
      addedCount,
      updatedCount,
      totalCount: strictlyFresh.length,
    });
  } catch (error) {
    console.error("[DIRECT_JOBS_SCAN_ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Direct scan failed" },
      { status: 500 }
    );
  }
}
