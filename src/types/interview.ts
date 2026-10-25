export type InterviewType = "job_link" | "job_description" | "custom_skills";

export type InterviewPhase =
  | "introduction"
  | "experience"
  | "technical_core"
  | "system_design"
  | "behavioral"
  | "situational"
  | "wrap_up";

export type SeniorityLevel = "junior" | "mid" | "senior" | "lead";

export type InterviewerPersona =
  | "friendly_lead"
  | "faang_bar_raiser"
  | "startup_cto"
  | "supportive_mentor";

export interface InterviewTarget {
  type: InterviewType;
  jobId?: string;
  jobTitle: string;
  company: string;
  jobDescription?: string;
  jobUrl?: string;
  skills: string[];
  seniorityLevel: SeniorityLevel;
  totalQuestions: number;
  persona: InterviewerPersona;
  voiceId?: string;
}

export interface InterviewQuestion {
  id: string;
  index: number;
  phase: InterviewPhase;
  phaseLabel: string;
  questionText: string;
  focusArea: string;
  followUpContext?: string;
}

export interface QuestionEvaluation {
  score: number; // 0 to 10
  verdict: "Exceptional" | "Good" | "Adequate" | "Needs Improvement" | "Poor";
  strengths: string[];
  improvements: string[];
  idealAnswer: string;
}

export interface ExchangeClarification {
  candidateQuery: string;
  interviewerReply: string;
  updatedQuestion?: string;
  timestamp: string;
}

export interface WrapUpDialogue {
  candidateQuestion: string;
  interviewerAnswer: string;
  timestamp: string;
}

export interface InterviewExchange {
  question: InterviewQuestion;
  candidateAnswer: string;
  clarifications?: ExchangeClarification[];
  audioDurationSeconds?: number;
  timestamp: string;
  evaluation?: QuestionEvaluation;
}

export interface CategoryBreakdown {
  technicalAccuracy: number; // 0 to 100
  communicationClarity: number; // 0 to 100
  problemSolving: number; // 0 to 100
  experienceDepth: number; // 0 to 100
  behavioralCulture: number; // 0 to 100
}

export interface PreparationRoadmapItem {
  topic: string;
  priority: "High" | "Medium" | "Low";
  recommendation: string;
  resources?: string[];
}

export interface InterviewSession {
  id: string;
  createdAt: string;
  completedAt?: string;
  target: InterviewTarget;
  status: "setup" | "mic_check" | "in_progress" | "evaluating" | "completed";
  currentQuestionIndex: number;
  totalQuestions: number;
  exchanges: InterviewExchange[];
  wrapUpDialogues?: WrapUpDialogue[];
  activeClarification?: {
    interviewerReply: string;
    updatedQuestion: string;
  };
  overallScore?: number; // 0 to 100
  hiringVerdict?: "Strong Hire" | "Hire" | "Leaning Hire" | "Leaning No Hire" | "No Hire";
  executiveSummary?: string;
  categoryBreakdown?: CategoryBreakdown;
  keyStrengths?: string[];
  criticalGaps?: string[];
  roadmap?: PreparationRoadmapItem[];
}

export const INTERVIEWER_PERSONAS: Record<
  InterviewerPersona,
  { name: string; title: string; style: string; tone: string; avatar: string }
> = {
  friendly_lead: {
    name: "Alex Vance",
    title: "Engineering Lead",
    style: "Conversational, encouraging, collaborative, and practical.",
    tone: "Friendly and constructive",
    avatar: "👨‍💻",
  },
  faang_bar_raiser: {
    name: "Dr. Evelyn Reed",
    title: "Principal Staff Engineer & Bar Raiser",
    style: "Rigorous, analytical, pushes for depth, edge-cases, and precision.",
    tone: "Direct, high-standard, and objective",
    avatar: "👩‍💼",
  },
  startup_cto: {
    name: "Marcus Thorne",
    title: "Startup CTO & Co-Founder",
    style: "Product-minded, pragmatic, high-velocity, ownership-oriented.",
    tone: "Fast-paced, practical, and candid",
    avatar: "🚀",
  },
  supportive_mentor: {
    name: "Sarah Jenkins",
    title: "Staff Developer & Technical Coach",
    style: "Guiding, structured, helps tease out candidate's best thoughts.",
    tone: "Supportive, warm, and insightful",
    avatar: "🌟",
  },
};
