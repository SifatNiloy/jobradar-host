import {
  Compass,
  FileText,
  Landmark,
  ListChecks,
  LucideIcon,
  Mic,
  NotebookPen,
  Radio,
  Target,
  TrendingUp,
  User,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  badge?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Jobs",
    items: [
      { label: "Discover", href: "/discover", icon: Compass, description: "Search the job database and scan for new roles" },
      { label: "Govt & bank jobs", href: "/govt-jobs", icon: Landmark, description: "Bangladesh government and bank circulars" },
      { label: "BD direct radar", href: "/direct-jobs", icon: Radio, description: "Posts from Facebook groups, LinkedIn and portals" },
      { label: "Application tracker", href: "/saved", icon: ListChecks, description: "Saved jobs and application status" },
    ],
  },
  {
    label: "Career tools",
    items: [
      { label: "Resume builder", href: "/resume-builder", icon: FileText, description: "Tailored, ATS-friendly resumes and CVs", badge: "New" },
      { label: "Skill insights", href: "/resume-builder/insights", icon: TrendingUp, description: "What your target jobs ask for and what to learn next", badge: "New" },
      { label: "Job fit analyzer", href: "/analyzer", icon: Target, description: "Check any job posting against your profile" },
      { label: "Mock interview", href: "/interview", icon: Mic, description: "Voice interview practice with feedback" },
    ],
  },
  {
    label: "You",
    items: [
      { label: "Profile & skills", href: "/profile", icon: User, description: "Skills, experience and uploaded resumes" },
      { label: "AI memory", href: "/memory", icon: NotebookPen, description: "Facts the AI remembers about you" },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label })));

export function findNavItem(pathname: string) {
  // Longest match wins, so /resume-builder/insights is not taken for /resume-builder.
  return [...ALL_NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
