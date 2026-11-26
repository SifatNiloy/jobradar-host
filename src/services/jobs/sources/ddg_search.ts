import { spawn } from "child_process";
import path from "path";
import { RawDiscoveredJob } from "@/types/job";

export interface DDGSearchParams {
  skills?: string[];
  countries?: string[];
  domains?: string[];
  limit?: number;
  track?: string;
  /** Run exactly these search queries instead of the built-in track matrix. */
  queries?: string[];
  /** Accept non-tech roles (teachers, bank officers, trainees, annotators...). */
  broad?: boolean;
  /** Soft time budget for the Python worker; it returns what it has when the budget runs out. */
  budgetSec?: number;
}

const HARD_KILL_MS = 300000; // 5 minute absolute ceiling for the Python worker

export async function fetchDDGJobs(params: DDGSearchParams = {}): Promise<RawDiscoveredJob[]> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (jobs: RawDiscoveredJob[]) => {
      if (settled) return;
      settled = true;
      resolve(jobs);
    };

    try {
      const scriptPath = path.join(process.cwd(), "src", "services", "discovery", "python_scraper.py");
      const skillsArg = (params.skills && params.skills.length > 0 ? params.skills : ["React.js", "Next.js", "TypeScript", "Node.js"]).join(",");
      const countriesArg = (params.countries && params.countries.length > 0 ? params.countries : ["Bangladesh"]).join(",");
      const domainsArg = (params.domains || []).join(",");
      const limitArg = String(params.limit || 20);
      const trackArg = params.track || "all";

      const args = [
        scriptPath,
        "--skills", skillsArg,
        "--countries", countriesArg,
        "--domains", domainsArg,
        "--limit", limitArg,
        "--track", trackArg
      ];
      if (params.queries && params.queries.length > 0) {
        args.push("--queries", params.queries.join("||"));
      }
      if (params.broad) {
        args.push("--broad");
      }
      if (params.budgetSec && params.budgetSec > 0) {
        args.push("--budget", String(Math.round(params.budgetSec)));
      }

      const pythonProcess = spawn("python", args);

      let stdoutData = "";
      let stderrData = "";

      pythonProcess.stdout.on("data", (data) => {
        stdoutData += data.toString();
      });

      pythonProcess.stderr.on("data", (data) => {
        stderrData += data.toString();
      });

      pythonProcess.on("error", (err) => {
        console.warn("Python search worker could not start:", err.message);
        finish([]);
      });

      pythonProcess.on("close", (code) => {
        clearTimeout(killTimer);
        if (code !== 0) {
          console.warn("Python search worker finished with code", code, stderrData.slice(-2000));
        }

        try {
          const jsonStart = stdoutData.indexOf("[");
          const jsonEnd = stdoutData.lastIndexOf("]");
          if (jsonStart !== -1 && jsonEnd !== -1) {
            const rawJson = stdoutData.substring(jsonStart, jsonEnd + 1);
            const parsed = JSON.parse(rawJson);
            if (Array.isArray(parsed)) {
              return finish(parsed);
            }
          }
        } catch (err) {
          console.error("Failed to parse DDG python search output:", err);
        }

        finish([]);
      });

      // Absolute ceiling (the Python worker normally honours --budget well before this)
      const killMs = params.budgetSec ? Math.min(HARD_KILL_MS, (params.budgetSec + 60) * 1000) : HARD_KILL_MS;
      const killTimer = setTimeout(() => {
        try {
          pythonProcess.kill();
        } catch {}
        finish([]);
      }, killMs);

    } catch (err) {
      console.error("Error executing DDG search worker:", err);
      finish([]);
    }
  });
}
