import { spawn } from "child_process";
import path from "path";
import { RawDiscoveredJob } from "@/types/job";

export interface DDGSearchParams {
  skills?: string[];
  countries?: string[];
  domains?: string[];
  limit?: number;
  track?: string;
}

export async function fetchDDGJobs(params: DDGSearchParams = {}): Promise<RawDiscoveredJob[]> {
  return new Promise((resolve) => {
    try {
      const scriptPath = path.join(process.cwd(), "src", "services", "discovery", "python_scraper.py");
      const skillsArg = (params.skills && params.skills.length > 0 ? params.skills : ["React.js", "Next.js", "TypeScript", "Node.js"]).join(",");
      const countriesArg = (params.countries && params.countries.length > 0 ? params.countries : ["Bangladesh"]).join(",");
      const domainsArg = (params.domains || []).join(",");
      const limitArg = String(params.limit || 20);
      const trackArg = params.track || "all";

      const pythonProcess = spawn("python", [
        scriptPath,
        "--skills", skillsArg,
        "--countries", countriesArg,
        "--domains", domainsArg,
        "--limit", limitArg,
        "--track", trackArg
      ]);

      let stdoutData = "";
      let stderrData = "";

      pythonProcess.stdout.on("data", (data) => {
        stdoutData += data.toString();
      });

      pythonProcess.stderr.on("data", (data) => {
        stderrData += data.toString();
      });

      pythonProcess.on("close", (code) => {
        if (code !== 0) {
          console.warn("Python search worker finished with code", code, stderrData);
        }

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
          console.error("Failed to parse DDG python search output:", err);
        }

        resolve([]);
      });

      // 300-second (5 minute) exhaustive search allowance for deep zero-miss scraping
      setTimeout(() => {
        try {
          pythonProcess.kill();
        } catch {}
        resolve([]);
      }, 300000);

    } catch (err) {
      console.error("Error executing DDG search worker:", err);
      resolve([]);
    }
  });
}
