export type MemoryCategory =
  | "background"
  | "skills_interests"
  | "career_goals"
  | "preferences"
  | "experience"
  | "personality"
  | "constraints"
  | "feedback"
  | "other";

export const MEMORY_CATEGORIES: {
  value: MemoryCategory;
  label: string;
  description: string;
  color: string;
}[] = [
  {
    value: "background",
    label: "Background & Identity",
    description: "Who you are, where you're from, education history",

    color: "blue",
  },
  {
    value: "skills_interests",
    label: "Skills & Interests",
    description: "Technologies, tools, hobbies, and passions",

    color: "cyan",
  },
  {
    value: "career_goals",
    label: "Career Goals",
    description: "Dream roles, target companies, career trajectory",

    color: "emerald",
  },
  {
    value: "preferences",
    label: "Preferences",
    description: "Work style, culture, salary expectations, location",

    color: "amber",
  },
  {
    value: "experience",
    label: "Past Experience",
    description: "Previous jobs, projects, achievements",

    color: "purple",
  },
  {
    value: "personality",
    label: "Personality & Values",
    description: "Work ethic, communication style, values",

    color: "pink",
  },
  {
    value: "constraints",
    label: "Constraints & Dealbreakers",
    description: "Things you absolutely need or want to avoid",

    color: "red",
  },
  {
    value: "feedback",
    label: "Feedback & Learnings",
    description: "What you liked/disliked about past opportunities",

    color: "indigo",
  },
  {
    value: "other",
    label: "Other",
    description: "Anything else the AI should know about you",

    color: "slate",
  },
];

export interface MemoryItem {
  id: string;
  content: string;
  category: MemoryCategory;
  source: "user" | "ai_inferred";
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryStore {
  memories: MemoryItem[];
  lastUpdated: string;
}

export const DEFAULT_MEMORY_STORE: MemoryStore = {
  memories: [],
  lastUpdated: new Date().toISOString(),
};

export function getCategoryMeta(category: MemoryCategory) {
  return (
    MEMORY_CATEGORIES.find((c) => c.value === category) ||
    MEMORY_CATEGORIES[MEMORY_CATEGORIES.length - 1]
  );
}
