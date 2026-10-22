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
  icon: string;
  color: string;
}[] = [
  {
    value: "background",
    label: "Background & Identity",
    description: "Who you are, where you're from, education history",
    icon: "🧑",
    color: "blue",
  },
  {
    value: "skills_interests",
    label: "Skills & Interests",
    description: "Technologies, tools, hobbies, and passions",
    icon: "⚡",
    color: "cyan",
  },
  {
    value: "career_goals",
    label: "Career Goals",
    description: "Dream roles, target companies, career trajectory",
    icon: "🎯",
    color: "emerald",
  },
  {
    value: "preferences",
    label: "Preferences",
    description: "Work style, culture, salary expectations, location",
    icon: "💡",
    color: "amber",
  },
  {
    value: "experience",
    label: "Past Experience",
    description: "Previous jobs, projects, achievements",
    icon: "💼",
    color: "purple",
  },
  {
    value: "personality",
    label: "Personality & Values",
    description: "Work ethic, communication style, values",
    icon: "🌟",
    color: "pink",
  },
  {
    value: "constraints",
    label: "Constraints & Dealbreakers",
    description: "Things you absolutely need or want to avoid",
    icon: "🚫",
    color: "red",
  },
  {
    value: "feedback",
    label: "Feedback & Learnings",
    description: "What you liked/disliked about past opportunities",
    icon: "📝",
    color: "indigo",
  },
  {
    value: "other",
    label: "Other",
    description: "Anything else the AI should know about you",
    icon: "📌",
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
