import { Job, SavedStatus } from "@/types/job";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { JobSourceConfig, DEFAULT_JOB_SOURCES } from "@/types/sources";
import { MemoryItem, MemoryStore, DEFAULT_MEMORY_STORE, MemoryCategory } from "@/types/memory";
import { InterviewSession } from "@/types/interview";
import { dataFile, readJson, readJsonCopy, updateJson, writeJson, Snapshot } from "@/server/json-store";

/**
 * Storage facade for the local JSON database in /data.
 * All reads go through the cached store in `src/server/json-store.ts`; writes are atomic.
 * The function signatures are kept stable because the Telegram alert pipeline
 * (scripts/job_alert.ts → services/jobs/fetcher.ts) shares this module.
 */

const JOBS_FILE = () => dataFile("jobs.json");
const PROFILE_FILE = () => dataFile("profile.json");
const SAVED_FILE = () => dataFile("saved.json");
const SOURCES_FILE = () => dataFile("sources.json");
const MEMORY_FILE = () => dataFile("memory.json");
const INTERVIEWS_FILE = () => dataFile("interviews.json");

const emptyArray = <T>() => [] as T[];

// ============================================================================
// Job sources
// ============================================================================

export async function getStoredSources(): Promise<JobSourceConfig[]> {
  const parsed = readJsonCopy<JobSourceConfig[] | null>(SOURCES_FILE(), () => null);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    writeJson(SOURCES_FILE(), DEFAULT_JOB_SOURCES);
    return structuredClone(DEFAULT_JOB_SOURCES);
  }

  const existingIds = new Set(parsed.map((s) => s.id));
  let changed = false;
  for (const defSource of DEFAULT_JOB_SOURCES) {
    if (!existingIds.has(defSource.id)) {
      parsed.push(defSource);
      changed = true;
    }
  }
  // Built-in sources are always enabled so discovery covers every supported board.
  for (const source of parsed) {
    if (!source.isCustom && !source.enabled) {
      source.enabled = true;
      changed = true;
    }
  }
  if (changed) writeJson(SOURCES_FILE(), parsed);
  return parsed;
}

export async function saveStoredSources(sources: JobSourceConfig[]): Promise<JobSourceConfig[]> {
  writeJson(SOURCES_FILE(), sources);
  return sources;
}

// ============================================================================
// Profile
// ============================================================================

function migrateProfile(parsed: UserProfile): UserProfile {
  if (!Array.isArray(parsed.resumes)) {
    if (parsed.resume) {
      const legacy = parsed.resume as UserProfile["resume"] & Record<string, unknown>;
      const migratedResume = {
        id: (legacy?.id as string) || "res-primary",
        label: (legacy?.label as string) || (legacy?.targetTitle as string) || "Primary Resume",
        targetTitle: (legacy?.targetTitle as string) || parsed.title || undefined,
        fileName: legacy?.fileName || "Resume.pdf",
        fileSize: legacy?.fileSize || 0,
        uploadedAt: legacy?.uploadedAt || new Date().toISOString(),
        extractedText: legacy?.extractedText || "",
        pageCount: legacy?.pageCount || 1,
        isActive: true,
        extractedData: legacy?.extractedData,
      };
      parsed.resumes = [migratedResume];
      parsed.activeResumeId = migratedResume.id;
      parsed.resume = migratedResume;
    } else {
      parsed.resumes = [];
    }
  } else if (parsed.resumes.length > 0 && !parsed.activeResumeId) {
    parsed.activeResumeId = parsed.resumes[0].id;
    parsed.resumes[0].isActive = true;
    parsed.resume = parsed.resumes[0];
  }

  if (Array.isArray(parsed.skills)) {
    parsed.skills = parsed.skills.map((s, idx) => ({
      ...s,
      id: s.id || `sk-${idx}-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    }));
  }
  return parsed;
}

export async function getStoredProfile(): Promise<UserProfile> {
  const snapshot = readJson<UserProfile | null>(PROFILE_FILE(), () => null);
  if (!snapshot.value) {
    writeJson(PROFILE_FILE(), DEFAULT_USER_PROFILE);
    return structuredClone(DEFAULT_USER_PROFILE);
  }
  return migrateProfile(structuredClone(snapshot.value));
}

export async function saveStoredProfile(profile: UserProfile): Promise<UserProfile> {
  profile.updatedAt = new Date().toISOString();
  writeJson(PROFILE_FILE(), profile);
  return profile;
}

// ============================================================================
// Jobs
// ============================================================================

/** Shared, read-only snapshot of the job lake. Do not mutate the returned array or its jobs. */
export function getJobsSnapshot(): Snapshot<Job[]> {
  const snapshot = readJson<Job[]>(JOBS_FILE(), emptyArray);
  return Array.isArray(snapshot.value) ? snapshot : { value: [], version: snapshot.version };
}

/** Mutable copy of all stored jobs. Prefer `getJobsSnapshot()` for read-only access. */
export async function getStoredJobs(): Promise<Job[]> {
  return structuredClone(getJobsSnapshot().value);
}

export async function saveStoredJobs(jobs: Job[]): Promise<Job[]> {
  writeJson(JOBS_FILE(), jobs);
  return jobs;
}

/**
 * Merge freshly computed match results into the stored jobs by id. Jobs added or removed while
 * the scores were being computed are kept as they are, so a slow rescore never clobbers a scan.
 */
export function mergeJobMatches(matches: Map<string, Job["match"]>): number {
  let merged = 0;
  updateJson<Job[]>(JOBS_FILE(), emptyArray, (jobs) => {
    for (const job of jobs) {
      const match = matches.get(job.id);
      if (match) {
        job.match = match;
        merged++;
      }
    }
  });
  return merged;
}

// ============================================================================
// Saved jobs / application tracker
// ============================================================================

export interface SavedJobEntry {
  jobId: string;
  status: SavedStatus;
  notes?: string;
  savedAt: string;
  updatedAt: string;
}

export async function getSavedJobEntries(): Promise<Record<string, SavedJobEntry>> {
  return readJsonCopy<Record<string, SavedJobEntry>>(SAVED_FILE(), () => ({}));
}

export function getSavedEntriesSnapshot(): Snapshot<Record<string, SavedJobEntry>> {
  return readJson<Record<string, SavedJobEntry>>(SAVED_FILE(), () => ({}));
}

export async function updateSavedJobStatus(
  jobId: string,
  status: SavedStatus | null,
  notes?: string
): Promise<Record<string, SavedJobEntry>> {
  const now = new Date().toISOString();
  return updateJson<Record<string, SavedJobEntry>>(SAVED_FILE(), () => ({}), (current) => {
    if (!status) {
      delete current[jobId];
      return;
    }
    current[jobId] = {
      jobId,
      status,
      notes: notes !== undefined ? notes : current[jobId]?.notes,
      savedAt: current[jobId]?.savedAt || now,
      updatedAt: now,
    };
  });
}

// ============================================================================
// Memory store — persistent AI context about the user
// ============================================================================

function emptyMemoryStore(): MemoryStore {
  return { ...DEFAULT_MEMORY_STORE, memories: [] };
}

function normalizeMemoryStore(store: MemoryStore | null): MemoryStore {
  return {
    memories: Array.isArray(store?.memories) ? store!.memories : [],
    lastUpdated: store?.lastUpdated || new Date().toISOString(),
  };
}

export async function getMemoryStore(): Promise<MemoryStore> {
  return normalizeMemoryStore(readJsonCopy<MemoryStore | null>(MEMORY_FILE(), () => null));
}

export async function saveMemoryStore(store: MemoryStore): Promise<MemoryStore> {
  store.lastUpdated = new Date().toISOString();
  writeJson(MEMORY_FILE(), store);
  return store;
}

function mutateMemories<T>(fn: (store: MemoryStore) => T): T {
  let result!: T;
  updateJson<MemoryStore>(MEMORY_FILE(), emptyMemoryStore, (raw) => {
    const store = normalizeMemoryStore(raw);
    result = fn(store);
    store.lastUpdated = new Date().toISOString();
    return store;
  });
  return result;
}

const newMemoryId = () => `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export async function addMemory(
  content: string,
  category: MemoryCategory,
  source: "user" | "ai_inferred" = "user",
  pinned: boolean = false
): Promise<MemoryItem> {
  const now = new Date().toISOString();
  const newMemory: MemoryItem = {
    id: newMemoryId(),
    content: content.trim(),
    category,
    source,
    pinned,
    createdAt: now,
    updatedAt: now,
  };
  mutateMemories((store) => store.memories.unshift(newMemory));
  return newMemory;
}

export async function updateMemory(
  id: string,
  updates: Partial<Pick<MemoryItem, "content" | "category" | "pinned">>
): Promise<MemoryItem | null> {
  return mutateMemories((store) => {
    const memory = store.memories.find((m) => m.id === id);
    if (!memory) return null;
    if (updates.content !== undefined) memory.content = updates.content.trim();
    if (updates.category !== undefined) memory.category = updates.category;
    if (updates.pinned !== undefined) memory.pinned = updates.pinned;
    memory.updatedAt = new Date().toISOString();
    return { ...memory };
  });
}

export async function deleteMemory(id: string): Promise<boolean> {
  return mutateMemories((store) => {
    const before = store.memories.length;
    store.memories = store.memories.filter((m) => m.id !== id);
    return store.memories.length !== before;
  });
}

export async function togglePinMemory(id: string): Promise<MemoryItem | null> {
  return mutateMemories((store) => {
    const memory = store.memories.find((m) => m.id === id);
    if (!memory) return null;
    memory.pinned = !memory.pinned;
    memory.updatedAt = new Date().toISOString();
    return { ...memory };
  });
}

const MEMORY_CATEGORY_LABELS: Record<string, string> = {
  background: "Background & Identity",
  skills_interests: "Skills & Interests",
  career_goals: "Career Goals",
  preferences: "Preferences",
  experience: "Past Experience",
  personality: "Personality & Values",
  constraints: "Constraints & Dealbreakers",
  feedback: "Feedback & Learnings",
  other: "Other Context",
};

/** All memories as a text block for AI system prompts. Pinned memories come first. */
export async function getMemoriesForAIContext(): Promise<string> {
  const store = await getMemoryStore();
  if (store.memories.length === 0) return "";

  const sorted = [...store.memories].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const grouped: Record<string, string[]> = {};
  for (const mem of sorted) {
    (grouped[mem.category] ||= []).push(`- ${mem.content}${mem.pinned ? " [IMPORTANT]" : ""}`);
  }

  let context = "PERSISTENT USER MEMORY (Remember these facts about the candidate):\n";
  for (const [category, items] of Object.entries(grouped)) {
    context += `\n[${MEMORY_CATEGORY_LABELS[category] || category}]\n${items.join("\n")}\n`;
  }
  return context;
}

export async function syncMemoriesFromProfile(): Promise<MemoryStore> {
  const profile = await getStoredProfile();
  const generated: { content: string; category: MemoryCategory; pinned?: boolean }[] = [];

  const eduStr = (profile.education || [])
    .map((e) => `${e.degree} from ${e.institution}${e.grade ? ` (GPA: ${e.grade})` : ""}`)
    .join("; ");
  if (eduStr || profile.currentLocation) {
    generated.push({
      content: `Background: Based in ${profile.currentLocation || "Dhaka, Bangladesh"}.${eduStr ? ` Education: ${eduStr}.` : ""}`,
      category: "background",
      pinned: true,
    });
  }

  if (profile.yearsOfExperience !== undefined || profile.title) {
    generated.push({
      content: `Experience: ${profile.yearsOfExperience ?? 2} years of practical software engineering experience as a ${profile.title || "Full Stack Developer"} (${profile.seniorityLevel || "Junior"}-level seniority).`,
      category: "experience",
      pinned: true,
    });
  }

  const topSkills = [...(profile.skills || [])]
    .sort((a, b) => (b.confidence || 0) - (a.confidence || 0))
    .slice(0, 8)
    .map((s) => `${s.name} (${s.confidence}/10)`)
    .join(", ");
  if (topSkills) {
    generated.push({ content: `Core Tech Stack: Highly skilled in ${topSkills}.`, category: "skills_interests" });
  }

  const targetRoles = (profile.preferredTitles || []).join(", ");
  const targetIndustries = (profile.preferredIndustries || []).join(", ");
  if (targetRoles || targetIndustries) {
    generated.push({
      content: `Career Goals: Actively targeting roles as ${targetRoles || "Software Engineer"}${targetIndustries ? ` in ${targetIndustries}` : ""}.`,
      category: "career_goals",
      pinned: true,
    });
  }

  const prefParts: string[] = [];
  if (profile.remotePreference) prefParts.push(`Prefers ${profile.remotePreference} work arrangements`);
  if (profile.expectedSalaryMin || profile.expectedSalaryMax) {
    prefParts.push(
      `Expected compensation: $${profile.expectedSalaryMin?.toLocaleString() || "60,000"} - $${profile.expectedSalaryMax?.toLocaleString() || "120,000"} ${profile.salaryCurrency || "USD"}`
    );
  }
  if (prefParts.length > 0) {
    generated.push({ content: `Preferences: ${prefParts.join(". ")}.`, category: "preferences" });
  }

  if (profile.noticePeriod) {
    generated.push({
      content: `Constraints: Notice period is ${profile.noticePeriod}. Requires remote flexibility or relocation support for positions outside ${profile.currentLocation || "Dhaka"}.`,
      category: "constraints",
    });
  }

  const now = new Date().toISOString();
  return mutateMemories((store) => {
    for (const item of generated) {
      const exists = store.memories.some(
        (m) => m.content.toLowerCase().trim() === item.content.toLowerCase().trim()
      );
      if (!exists) {
        store.memories.unshift({
          id: newMemoryId(),
          content: item.content,
          category: item.category,
          source: "ai_inferred",
          pinned: item.pinned || false,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    return { memories: [...store.memories], lastUpdated: now };
  });
}

// ============================================================================
// Mock interview sessions
// ============================================================================

export async function getStoredInterviews(): Promise<InterviewSession[]> {
  const value = readJsonCopy<InterviewSession[]>(INTERVIEWS_FILE(), emptyArray);
  return Array.isArray(value) ? value : [];
}

export async function saveInterviewSession(session: InterviewSession): Promise<InterviewSession> {
  updateJson<InterviewSession[]>(INTERVIEWS_FILE(), emptyArray, (current) => {
    const list = Array.isArray(current) ? current : [];
    const idx = list.findIndex((s) => s.id === session.id);
    if (idx >= 0) list[idx] = session;
    else list.unshift(session);
    return list;
  });
  return session;
}

export async function getInterviewSessionById(id: string): Promise<InterviewSession | null> {
  const current = await getStoredInterviews();
  return current.find((s) => s.id === id) || null;
}

export async function deleteInterviewSession(id: string): Promise<boolean> {
  let removed = false;
  updateJson<InterviewSession[]>(INTERVIEWS_FILE(), emptyArray, (current) => {
    const list = Array.isArray(current) ? current : [];
    const filtered = list.filter((s) => s.id !== id);
    removed = filtered.length !== list.length;
    return filtered;
  });
  return removed;
}
