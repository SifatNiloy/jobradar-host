import fs from "fs";
import path from "path";
import { Job, SavedStatus } from "@/types/job";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { JobSourceConfig, DEFAULT_JOB_SOURCES } from "@/types/sources";
import { computeJobMatch } from "@/services/ai/scorer";

const DATA_DIR = path.join(process.cwd(), "data");
const JOBS_FILE = path.join(DATA_DIR, "jobs.json");
const PROFILE_FILE = path.join(DATA_DIR, "profile.json");
const SAVED_FILE = path.join(DATA_DIR, "saved.json");
const SOURCES_FILE = path.join(DATA_DIR, "sources.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export async function getStoredSources(): Promise<JobSourceConfig[]> {
  ensureDataDir();
  if (!fs.existsSync(SOURCES_FILE)) {
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(DEFAULT_JOB_SOURCES, null, 2), "utf8");
    return DEFAULT_JOB_SOURCES;
  }
  try {
    const raw = fs.readFileSync(SOURCES_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_JOB_SOURCES;
  } catch {
    return DEFAULT_JOB_SOURCES;
  }
}

export async function saveStoredSources(sources: JobSourceConfig[]): Promise<JobSourceConfig[]> {
  ensureDataDir();
  fs.writeFileSync(SOURCES_FILE, JSON.stringify(sources, null, 2), "utf8");
  return sources;
}

export async function getStoredProfile(): Promise<UserProfile> {
  ensureDataDir();
  if (!fs.existsSync(PROFILE_FILE)) {
    fs.writeFileSync(PROFILE_FILE, JSON.stringify(DEFAULT_USER_PROFILE, null, 2), "utf8");
    return DEFAULT_USER_PROFILE;
  }
  try {
    const raw = fs.readFileSync(PROFILE_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export async function saveStoredProfile(profile: UserProfile): Promise<UserProfile> {
  ensureDataDir();
  profile.updatedAt = new Date().toISOString();
  fs.writeFileSync(PROFILE_FILE, JSON.stringify(profile, null, 2), "utf8");
  return profile;
}

export async function getStoredJobs(): Promise<Job[]> {
  ensureDataDir();
  if (!fs.existsSync(JOBS_FILE)) {
    fs.writeFileSync(JOBS_FILE, JSON.stringify([], null, 2), "utf8");
    return [];
  }

  try {
    const raw = fs.readFileSync(JOBS_FILE, "utf8");
    const jobs: Job[] = JSON.parse(raw);
    return Array.isArray(jobs) ? jobs : [];
  } catch {
    return [];
  }
}

export async function saveStoredJobs(jobs: Job[]): Promise<Job[]> {
  ensureDataDir();
  fs.writeFileSync(JOBS_FILE, JSON.stringify(jobs, null, 2), "utf8");
  return jobs;
}

export interface SavedJobEntry {
  jobId: string;
  status: SavedStatus;
  notes?: string;
  savedAt: string;
  updatedAt: string;
}

export async function getSavedJobEntries(): Promise<Record<string, SavedJobEntry>> {
  ensureDataDir();
  if (!fs.existsSync(SAVED_FILE)) {
    fs.writeFileSync(SAVED_FILE, JSON.stringify({}, null, 2), "utf8");
    return {};
  }
  try {
    const raw = fs.readFileSync(SAVED_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function updateSavedJobStatus(jobId: string, status: SavedStatus | null, notes?: string): Promise<Record<string, SavedJobEntry>> {
  ensureDataDir();
  const current = await getSavedJobEntries();
  const now = new Date().toISOString();

  if (!status) {
    delete current[jobId];
  } else {
    current[jobId] = {
      jobId,
      status,
      notes: notes !== undefined ? notes : current[jobId]?.notes,
      savedAt: current[jobId]?.savedAt || now,
      updatedAt: now
    };
  }

  fs.writeFileSync(SAVED_FILE, JSON.stringify(current, null, 2), "utf8");
  return current;
}
