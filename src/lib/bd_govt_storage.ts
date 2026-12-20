import { BdGovtJob } from "@/types/bd_govt_job";
import { dataFile, readJson, writeJson } from "@/server/json-store";
import { resolveGovtJobUrls } from "./bd_govt_urls";

/**
 * Storage for Bangladesh government and bank job circulars collected by the live scanner.
 * There is no built-in sample data: an empty file means "run a scan".
 */

const BD_GOVT_JOBS_FILE = () => dataFile("bd_govt_jobs.json");

export async function getStoredBdGovtJobs(): Promise<BdGovtJob[]> {
  const raw = readJson<BdGovtJob[]>(BD_GOVT_JOBS_FILE(), () => []).value;
  const jobs = Array.isArray(raw) ? raw : [];

  // Normalize links to the official portals for each organization.
  return jobs.map((j) => {
    const { circularUrl, applyUrl, portalName } = resolveGovtJobUrls(j);
    return {
      ...j,
      circularUrl,
      applyUrl,
      sourcePortal: j.sourcePortal && !j.sourcePortal.includes("http") ? j.sourcePortal : portalName,
    };
  });
}

export async function saveStoredBdGovtJobs(jobs: BdGovtJob[]): Promise<BdGovtJob[]> {
  writeJson(BD_GOVT_JOBS_FILE(), jobs);
  return jobs;
}
