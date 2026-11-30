import { spawn } from "child_process";
import path from "path";
import { BdGovtJob } from "@/types/bd_govt_job";
import { getStoredBdGovtJobs, saveStoredBdGovtJobs } from "@/lib/bd_govt_storage";

/** Whole days until the deadline (0 = closes today, negative = expired). Unknown deadlines count as open. */
export function calculateDaysRemaining(deadlineStr: string): number {
  const deadline = new Date(deadlineStr);
  if (!deadlineStr || Number.isNaN(deadline.getTime())) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  deadline.setHours(0, 0, 0, 0);
  return Math.round((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export async function runBdGovtLiveScan(): Promise<{
  jobs: BdGovtJob[];
  newCount: number;
  totalCount: number;
}> {
  const existingJobs = await getStoredBdGovtJobs();
  const seenUrls = new Set(existingJobs.map((j) => j.applyUrl.toLowerCase().trim()));
  const seenTitles = new Set(existingJobs.map((j) => `${j.organization}-${j.title}`.toLowerCase().replace(/[^a-z0-9]/g, "")));

  const liveJobs = await fetchLiveCircularsFromPython();
  const newJobs: BdGovtJob[] = [];

  for (const job of liveJobs) {
    const cleanUrl = (job.applyUrl || "").toLowerCase().trim();
    const normKey = `${job.organization}-${job.title}`.toLowerCase().replace(/[^a-z0-9]/g, "");

    if (!seenUrls.has(cleanUrl) && !seenTitles.has(normKey)) {
      seenUrls.add(cleanUrl);
      seenTitles.add(normKey);
      newJobs.push(job);
    }
  }

  // Merge new jobs with existing jobs
  const merged = [...newJobs, ...existingJobs];

  // Re-calculate daysRemaining and filter out circulars expired more than 30 days ago
  const validJobs = merged
    .map((j) => {
      const days = calculateDaysRemaining(j.deadline);
      return { ...j, daysRemaining: days };
    })
    .filter((j) => (j.daysRemaining ?? 0) >= -30);

  // Sort: active circulars ending soonest first, then newest
  validJobs.sort((a, b) => {
    // Put featured at top if still active
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;

    // Both active: sort by deadline ascending (ending soonest first)
    const aDays = a.daysRemaining ?? 999;
    const bDays = b.daysRemaining ?? 999;
    if (aDays > 0 && bDays > 0) {
      return aDays - bDays;
    }
    return bDays - aDays;
  });

  await saveStoredBdGovtJobs(validJobs);

  return {
    jobs: validJobs,
    newCount: newJobs.length,
    totalCount: validJobs.length
  };
}

async function fetchLiveCircularsFromPython(): Promise<BdGovtJob[]> {
  return new Promise((resolve) => {
    try {
      const scriptPath = path.join(process.cwd(), "src", "services", "bd_govt", "python_bd_govt_scraper.py");
      const pythonProcess = spawn("python", [scriptPath]);

      let stdoutData = "";

      pythonProcess.stdout.on("data", (data) => {
        stdoutData += data.toString();
      });

      pythonProcess.stderr.on("data", () => {});

      pythonProcess.on("close", () => {
        try {
          const jsonStart = stdoutData.indexOf("[");
          const jsonEnd = stdoutData.lastIndexOf("]");
          if (jsonStart !== -1 && jsonEnd !== -1) {
            const rawJson = stdoutData.substring(jsonStart, jsonEnd + 1);
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed)) {
              return resolve(parsed);
            }
          }
        } catch (err) {
          console.warn("[BD Govt Scraper] Parse error:", err);
        }
        resolve([]);
      });

      // 60-second timeout safety
      setTimeout(() => {
        try {
          pythonProcess.kill();
        } catch {}
        resolve([]);
      }, 60000);
    } catch (err) {
      console.warn("[BD Govt Scraper] Spawn error:", err);
      resolve([]);
    }
  });
}

