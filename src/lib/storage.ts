import fs from "fs";
import path from "path";
import { Job, SavedStatus } from "@/types/job";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { JobSourceConfig, DEFAULT_JOB_SOURCES } from "@/types/sources";
import { MemoryItem, MemoryStore, DEFAULT_MEMORY_STORE, MemoryCategory } from "@/types/memory";
import { InterviewSession } from "@/types/interview";

const DATA_DIR = path.join(process.cwd(), "data");
const JOBS_FILE = path.join(DATA_DIR, "jobs.json");
const PROFILE_FILE = path.join(DATA_DIR, "profile.json");
const SAVED_FILE = path.join(DATA_DIR, "saved.json");
const SOURCES_FILE = path.join(DATA_DIR, "sources.json");
const MEMORY_FILE = path.join(DATA_DIR, "memory.json");
const INTERVIEWS_FILE = path.join(DATA_DIR, "interviews.json");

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
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_JOB_SOURCES;

    const existingIds = new Set(parsed.map((s: JobSourceConfig) => s.id));
    let hasNew = false;
    for (const defSource of DEFAULT_JOB_SOURCES) {
      if (!existingIds.has(defSource.id)) {
        parsed.push(defSource);
        hasNew = true;
      }
    }
    // Ensure all default sources are active so maximum worldwide jobs are retrieved
    for (const source of parsed) {
      if (!source.isCustom && !source.enabled) {
        source.enabled = true;
        hasNew = true;
      }
    }
    const globalWeb = parsed.find((s: JobSourceConfig) => s.id === "src-global-web");
    if (globalWeb && !globalWeb.enabled) {
      globalWeb.enabled = true;
      hasNew = true;
    }
    if (hasNew) {
      fs.writeFileSync(SOURCES_FILE, JSON.stringify(parsed, null, 2), "utf8");
    }
    return parsed;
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
    const parsed: UserProfile = JSON.parse(raw);

    // Seamless migration: Ensure resumes array exists
    if (!Array.isArray(parsed.resumes)) {
      if (parsed.resume) {
        const migratedResume = {
          id: (parsed.resume as any).id || "res-primary",
          label: (parsed.resume as any).label || (parsed.resume as any).targetTitle || "Primary Resume",
          targetTitle: (parsed.resume as any).targetTitle || parsed.title || undefined,
          fileName: parsed.resume.fileName || "Resume.pdf",
          fileSize: parsed.resume.fileSize || 0,
          uploadedAt: parsed.resume.uploadedAt || new Date().toISOString(),
          extractedText: parsed.resume.extractedText || "",
          pageCount: parsed.resume.pageCount || 1,
          isActive: true,
          extractedData: (parsed.resume as any).extractedData,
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

    // Ensure all skills have guaranteed unique IDs
    if (Array.isArray(parsed.skills)) {
      parsed.skills = parsed.skills.map((s, idx) => ({
        ...s,
        id: s.id || `sk-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      }));
    }

    return parsed;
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

// ============================================================================
// Memory Store — Persistent AI Memory / Context about the user
// ============================================================================

export async function getMemoryStore(): Promise<MemoryStore> {
  ensureDataDir();
  if (!fs.existsSync(MEMORY_FILE)) {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(DEFAULT_MEMORY_STORE, null, 2), "utf8");
    return { ...DEFAULT_MEMORY_STORE, memories: [] };
  }
  try {
    const raw = fs.readFileSync(MEMORY_FILE, "utf8");
    const store = JSON.parse(raw) as MemoryStore;
    return {
      memories: Array.isArray(store.memories) ? store.memories : [],
      lastUpdated: store.lastUpdated || new Date().toISOString(),
    };
  } catch {
    return { ...DEFAULT_MEMORY_STORE, memories: [] };
  }
}

export async function saveMemoryStore(store: MemoryStore): Promise<MemoryStore> {
  ensureDataDir();
  store.lastUpdated = new Date().toISOString();
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(store, null, 2), "utf8");
  return store;
}

export async function addMemory(
  content: string,
  category: MemoryCategory,
  source: "user" | "ai_inferred" = "user",
  pinned: boolean = false
): Promise<MemoryItem> {
  const store = await getMemoryStore();
  const now = new Date().toISOString();
  const newMemory: MemoryItem = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    content: content.trim(),
    category,
    source,
    pinned,
    createdAt: now,
    updatedAt: now,
  };
  store.memories.unshift(newMemory);
  await saveMemoryStore(store);
  return newMemory;
}

export async function updateMemory(
  id: string,
  updates: Partial<Pick<MemoryItem, "content" | "category" | "pinned">>
): Promise<MemoryItem | null> {
  const store = await getMemoryStore();
  const idx = store.memories.findIndex((m) => m.id === id);
  if (idx === -1) return null;

  const memory = store.memories[idx];
  if (updates.content !== undefined) memory.content = updates.content.trim();
  if (updates.category !== undefined) memory.category = updates.category;
  if (updates.pinned !== undefined) memory.pinned = updates.pinned;
  memory.updatedAt = new Date().toISOString();

  store.memories[idx] = memory;
  await saveMemoryStore(store);
  return memory;
}

export async function deleteMemory(id: string): Promise<boolean> {
  const store = await getMemoryStore();
  const initialLength = store.memories.length;
  store.memories = store.memories.filter((m) => m.id !== id);
  if (store.memories.length === initialLength) return false;
  await saveMemoryStore(store);
  return true;
}

export async function togglePinMemory(id: string): Promise<MemoryItem | null> {
  const store = await getMemoryStore();
  const memory = store.memories.find((m) => m.id === id);
  if (!memory) return null;
  memory.pinned = !memory.pinned;
  memory.updatedAt = new Date().toISOString();
  await saveMemoryStore(store);
  return memory;
}

/**
 * Generates a formatted text block of all user memories,
 * designed to be injected into AI system prompts for context-aware responses.
 */
export async function getMemoriesForAIContext(): Promise<string> {
  const store = await getMemoryStore();
  if (store.memories.length === 0) return "";

  const grouped: Record<string, string[]> = {};
  // Pinned memories first, then by creation date (newest first)
  const sorted = [...store.memories].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  for (const mem of sorted) {
    const key = mem.category;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(`- ${mem.content}${mem.pinned ? " [IMPORTANT]" : ""}`);
  }

  const categoryLabels: Record<string, string> = {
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

  let context = "PERSISTENT USER MEMORY (Remember these facts about the candidate):\n";
  for (const [category, items] of Object.entries(grouped)) {
    context += `\n[${categoryLabels[category] || category}]\n`;
    context += items.join("\n") + "\n";
  }

  return context;
}

export async function syncMemoriesFromProfile(): Promise<MemoryStore> {
  const profile = await getStoredProfile();
  const store = await getMemoryStore();

  const generatedMemories: { content: string; category: MemoryCategory; pinned?: boolean }[] = [];

  // Background
  const eduStr = (profile.education || [])
    .map((e) => `${e.degree} from ${e.institution}${e.grade ? ` (GPA: ${e.grade})` : ""}`)
    .join("; ");
  if (eduStr || profile.currentLocation) {
    generatedMemories.push({
      content: `Background: Based in ${profile.currentLocation || "Dhaka, Bangladesh"}.${eduStr ? ` Education: ${eduStr}.` : ""}`,
      category: "background",
      pinned: true,
    });
  }

  // Experience
  if (profile.yearsOfExperience !== undefined || profile.title) {
    generatedMemories.push({
      content: `Experience: ${profile.yearsOfExperience ?? 2} years of practical software engineering experience as a ${profile.title || "Full Stack Developer"} (${profile.seniorityLevel || "Junior"}-level seniority).`,
      category: "experience",
      pinned: true,
    });
  }

  // Skills & Interests
  const topSkills = (profile.skills || [])
    .sort((a, b) => (b.confidence || 0) - (a.confidence || 0))
    .slice(0, 8)
    .map((s) => `${s.name} (${s.confidence}/10)`)
    .join(", ");
  if (topSkills) {
    generatedMemories.push({
      content: `Core Tech Stack: Highly skilled in ${topSkills}.`,
      category: "skills_interests",
      pinned: false,
    });
  }

  // Career Goals
  const targetRoles = (profile.preferredTitles || []).join(", ");
  const targetIndustries = (profile.preferredIndustries || []).join(", ");
  if (targetRoles || targetIndustries) {
    generatedMemories.push({
      content: `Career Goals: Actively targeting roles as ${targetRoles || "Software Engineer"}${targetIndustries ? ` in ${targetIndustries}` : ""}.`,
      category: "career_goals",
      pinned: true,
    });
  }

  // Preferences
  const prefParts: string[] = [];
  if (profile.remotePreference) {
    prefParts.push(`Prefers ${profile.remotePreference} work arrangements`);
  }
  if (profile.expectedSalaryMin || profile.expectedSalaryMax) {
    prefParts.push(`Expected compensation: $${profile.expectedSalaryMin?.toLocaleString() || "60,000"} - $${profile.expectedSalaryMax?.toLocaleString() || "120,000"} ${profile.salaryCurrency || "USD"}`);
  }
  if (prefParts.length > 0) {
    generatedMemories.push({
      content: `Preferences: ${prefParts.join(". ")}.`,
      category: "preferences",
      pinned: false,
    });
  }

  // Constraints
  if (profile.noticePeriod) {
    generatedMemories.push({
      content: `Constraints: Notice period is ${profile.noticePeriod}. Requires remote flexibility or relocation support for positions outside ${profile.currentLocation || "Dhaka"}.`,
      category: "constraints",
      pinned: false,
    });
  }

  const now = new Date().toISOString();
  for (const item of generatedMemories) {
    const exists = store.memories.some(
      (m) => m.content.toLowerCase().trim() === item.content.toLowerCase().trim()
    );
    if (!exists) {
      store.memories.unshift({
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        content: item.content,
        category: item.category,
        source: "ai_inferred",
        pinned: item.pinned || false,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  await saveMemoryStore(store);
  return store;
}

// ============================================================================
// Mock Interview Sessions Storage
// ============================================================================

export async function getStoredInterviews(): Promise<InterviewSession[]> {
  ensureDataDir();
  if (!fs.existsSync(INTERVIEWS_FILE)) {
    fs.writeFileSync(INTERVIEWS_FILE, JSON.stringify([], null, 2), "utf8");
    return [];
  }
  try {
    const raw = fs.readFileSync(INTERVIEWS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveInterviewSession(session: InterviewSession): Promise<InterviewSession> {
  ensureDataDir();
  const current = await getStoredInterviews();
  const idx = current.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    current[idx] = session;
  } else {
    current.unshift(session);
  }
  fs.writeFileSync(INTERVIEWS_FILE, JSON.stringify(current, null, 2), "utf8");
  return session;
}

export async function getInterviewSessionById(id: string): Promise<InterviewSession | null> {
  const current = await getStoredInterviews();
  return current.find((s) => s.id === id) || null;
}

export async function deleteInterviewSession(id: string): Promise<boolean> {
  ensureDataDir();
  const current = await getStoredInterviews();
  const filtered = current.filter((s) => s.id !== id);
  if (filtered.length === current.length) return false;
  fs.writeFileSync(INTERVIEWS_FILE, JSON.stringify(filtered, null, 2), "utf8");
  return true;
}

