"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MemoryItem,
  MemoryStore,
  MemoryCategory,
  MEMORY_CATEGORIES,
  getCategoryMeta,
} from "@/types/memory";
import {
  Ban,
  Briefcase,
  Code2,
  MessageSquareText,
  NotebookPen,
  SlidersHorizontal,
  Tag,
  Target,
  Users,
  Plus,
  Search,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  X,
  Check,
  Filter,
  ChevronDown,
  AlertTriangle,
  Clock,
  User,
  LayoutGrid,
  List,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ViewMode = "grid" | "list";
type FilterCategory = MemoryCategory | "all";

const CATEGORY_ICONS: Record<MemoryCategory, typeof User> = {
  background: User,
  skills_interests: Code2,
  career_goals: Target,
  preferences: SlidersHorizontal,
  experience: Briefcase,
  personality: Users,
  constraints: Ban,
  feedback: MessageSquareText,
  other: Tag,
};

function CategoryIcon({ category }: { category: MemoryCategory }) {
  const Icon = CATEGORY_ICONS[category] || Tag;
  return <Icon className="h-3.5 w-3.5 shrink-0" />;
}

export default function MemoryPage() {
  const queryClient = useQueryClient();

  // UI States
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<FilterCategory>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  // Add form states
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("other");

  // Edit states
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState<MemoryCategory>("other");

  // Fetch memories
  const { data: memoryStore, isLoading } = useQuery<MemoryStore>({
    queryKey: ["memories"],
    queryFn: async () => {
      const res = await fetch("/api/memory");
      if (!res.ok) throw new Error("Failed to load memories");
      return res.json();
    },
  });

  const memories = memoryStore?.memories || [];

  // Add memory mutation
  const addMutation = useMutation({
    mutationFn: async (data: { content: string; category: MemoryCategory }) => {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      setNewContent("");
      setNewCategory("other");
      setShowAddForm(false);
    },
  });

  // Sync from profile mutation
  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_profile" }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
  });

  // Update memory mutation
  const updateMutation = useMutation({
    mutationFn: async (data: {
      id: string;
      content?: string;
      category?: MemoryCategory;
      action?: string;
    }) => {
      const res = await fetch("/api/memory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      setEditingId(null);
    },
  });

  // Delete memory mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/memory?id=${id}`, { method: "DELETE" });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["memories"] });
      setDeletingId(null);
    },
  });

  // Filter and search
  const filteredMemories = memories.filter((m) => {
    const matchesCategory =
      filterCategory === "all" || m.category === filterCategory;
    const matchesSearch =
      !searchQuery.trim() ||
      m.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Sort: pinned first, then newest
  const sortedMemories = [...filteredMemories].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  // Stats
  const totalCount = memories.length;
  const pinnedCount = memories.filter((m) => m.pinned).length;
  const aiInferredCount = memories.filter(
    (m) => m.source === "ai_inferred"
  ).length;
  const categoryCounts = MEMORY_CATEGORIES.map((cat) => ({
    ...cat,
    count: memories.filter((m) => m.category === cat.value).length,
  }));

  const handleStartEdit = (memory: MemoryItem) => {
    setEditingId(memory.id);
    setEditContent(memory.content);
    setEditCategory(memory.category);
  };

  const handleSaveEdit = () => {
    if (!editingId || !editContent.trim()) return;
    updateMutation.mutate({
      id: editingId,
      content: editContent,
      category: editCategory,
    });
  };

  const handleTogglePin = (id: string) => {
    updateMutation.mutate({ id, action: "toggle_pin" });
  };

  const handleAdd = () => {
    if (!newContent.trim()) return;
    addMutation.mutate({ content: newContent, category: newCategory });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours === 0) {
        const diffMins = Math.floor(diffMs / (1000 * 60));
        return diffMins <= 1 ? "Just now" : `${diffMins}m ago`;
      }
      return `${diffHours}h ago`;
    }
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year:
        date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
  };

  const getCategoryColor = (category: string, variant: "bg" | "text" | "border") => {
    const colorMap: Record<string, Record<string, string>> = {
      blue: {
        bg: "bg-blue-500/15",
        text: "text-blue-300",
        border: "border-blue-500/30",
      },
      cyan: {
        bg: "bg-cyan-500/15",
        text: "text-cyan-300",
        border: "border-cyan-500/30",
      },
      emerald: {
        bg: "bg-emerald-500/15",
        text: "text-emerald-300",
        border: "border-emerald-500/30",
      },
      amber: {
        bg: "bg-amber-500/15",
        text: "text-amber-300",
        border: "border-amber-500/30",
      },
      purple: {
        bg: "bg-purple-500/15",
        text: "text-purple-300",
        border: "border-purple-500/30",
      },
      pink: {
        bg: "bg-pink-500/15",
        text: "text-pink-300",
        border: "border-pink-500/30",
      },
      red: {
        bg: "bg-red-500/15",
        text: "text-red-300",
        border: "border-red-500/30",
      },
      indigo: {
        bg: "bg-indigo-500/15",
        text: "text-indigo-300",
        border: "border-indigo-500/30",
      },
      slate: {
        bg: "bg-slate-500/15",
        text: "text-slate-300",
        border: "border-slate-500/30",
      },
    };
    const meta = getCategoryMeta(category as MemoryCategory);
    return colorMap[meta.color]?.[variant] || colorMap.slate[variant];
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Loading your AI memory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 animate-fade-in pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <NotebookPen className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              AI Memory
            </h1>
            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-400/30">
              Context Engine
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            Everything the AI knows and remembers about you — your background,
            goals, preferences, and past experiences. This memory is used across
            all AI features to give you deeply personalized advice.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            title="Automatically infer and extract memories from your candidate profile and resume"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-purple-500/50 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 text-purple-400", syncMutation.isPending && "animate-spin")} />
            <span>{syncMutation.isPending ? "Syncing..." : "Sync from Profile"}</span>
          </button>

          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Memory</span>
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: "Total Memories",
            value: totalCount,
            icon: NotebookPen,
            color: "purple",
          },
          {
            label: "Pinned",
            value: pinnedCount,
            icon: Pin,
            color: "amber",
          },
          {
            label: "AI Inferred",
            value: aiInferredCount,
            icon: MessageSquareText,
            color: "cyan",
          },
          {
            label: "Categories Used",
            value: categoryCounts.filter((c) => c.count > 0).length,
            icon: LayoutGrid,
            color: "emerald",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex items-center gap-3 shadow-md"
            >
              <div
                className={cn(
                  "h-9 w-9 rounded-xl flex items-center justify-center shrink-0",
                  stat.color === "purple" &&
                    "bg-purple-500/15 text-purple-400 border border-purple-500/25",
                  stat.color === "amber" &&
                    "bg-amber-500/15 text-amber-400 border border-amber-500/25",
                  stat.color === "cyan" &&
                    "bg-cyan-500/15 text-cyan-400 border border-cyan-500/25",
                  stat.color === "emerald" &&
                    "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xl font-extrabold text-white">
                  {stat.value}
                </p>
                <p className="text-[11px] text-slate-400 font-medium">
                  {stat.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Memory Form (slide-down) */}
      {showAddForm && (
        <div className="bg-slate-900/95 border border-purple-500/30 rounded-3xl p-6 shadow-2xl space-y-5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <NotebookPen className="h-4 w-4 text-purple-400" />
              Add New Memory
            </h3>
            <button
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                What should the AI remember about you?
              </label>
              <textarea
                rows={3}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="e.g. I prefer remote-first companies with async communication culture, or I have 3 years of experience building fintech applications with React and Node.js..."
                className="w-full p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {MEMORY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setNewCategory(cat.value)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border",
                      newCategory === cat.value
                        ? "bg-purple-600/20 text-purple-300 border-purple-500/40 shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-800 border-slate-800"
                    )}
                  >
                    <CategoryIcon category={cat.value} />
                    <span className="truncate">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAdd}
                disabled={!newContent.trim() || addMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-lg shadow-purple-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {addMutation.isPending ? (
                  <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Save Memory</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memories..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-all"
          />
          <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-3" />
        </div>

        {/* Category Filter Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowFilterDropdown(!showFilterDropdown)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border min-w-[180px] justify-between",
              filterCategory !== "all"
                ? "bg-purple-600/15 text-purple-300 border-purple-500/30"
                : "text-slate-400 hover:text-white bg-slate-900/90 border-slate-800"
            )}
          >
            <span className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5" />
              {filterCategory === "all"
                ? "All Categories"
                : getCategoryMeta(filterCategory).label}
            </span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {showFilterDropdown && (
            <div className="absolute top-full mt-1 right-0 z-50 w-64 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
              <button
                onClick={() => {
                  setFilterCategory("all");
                  setShowFilterDropdown(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer",
                  filterCategory === "all"
                    ? "bg-purple-600/20 text-purple-300"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
              >
                <span>All Categories</span>
                <span className="text-[10px] text-slate-500">
                  {totalCount}
                </span>
              </button>
              {MEMORY_CATEGORIES.map((cat) => {
                const count = memories.filter(
                  (m) => m.category === cat.value
                ).length;
                return (
                  <button
                    key={cat.value}
                    onClick={() => {
                      setFilterCategory(cat.value);
                      setShowFilterDropdown(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer",
                      filterCategory === cat.value
                        ? "bg-purple-600/20 text-purple-300"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <CategoryIcon category={cat.value} />
                      <span>{cat.label}</span>
                    </span>
                    <span className="text-[10px] text-slate-500">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl p-0.5">
          <button
            onClick={() => setViewMode("grid")}
            className={cn(
              "p-2 rounded-lg transition-all cursor-pointer",
              viewMode === "grid"
                ? "bg-purple-600 text-white shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={cn(
              "p-2 rounded-lg transition-all cursor-pointer",
              viewMode === "list"
                ? "bg-purple-600 text-white shadow-md"
                : "text-slate-400 hover:text-white"
            )}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Empty State */}
      {sortedMemories.length === 0 && (
        <div className="p-16 text-center border-2 border-dashed border-slate-800 rounded-3xl">
          <div className="h-16 w-16 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mx-auto mb-4">
            <NotebookPen className="h-6 w-6 text-purple-400" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">
            {searchQuery || filterCategory !== "all"
              ? "No memories match your filter"
              : "No memories yet"}
          </h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            {searchQuery || filterCategory !== "all"
              ? "Try adjusting your search or filter to find what you're looking for."
              : "Start adding things the AI should remember about you — your background, career goals, preferences, and dealbreakers. This makes every AI response deeply personalized."}
          </p>
          {!searchQuery && filterCategory === "all" && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 border border-purple-500/30 hover:border-purple-500 text-purple-300 text-sm font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={cn("h-4 w-4 text-purple-400", syncMutation.isPending && "animate-spin")} />
                <span>Sync Memories from Profile</span>
              </button>
              <button
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold shadow-lg shadow-purple-500/20 transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Your First Memory
              </button>
            </div>
          )}
        </div>
      )}

      {/* Memory Cards */}
      {sortedMemories.length > 0 && (
        <div
          className={cn(
            viewMode === "grid"
              ? "grid grid-cols-1 md:grid-cols-2 gap-4"
              : "space-y-3"
          )}
        >
          {sortedMemories.map((memory) => {
            const meta = getCategoryMeta(memory.category);
            const isEditing = editingId === memory.id;
            const isDeleting = deletingId === memory.id;

            return (
              <div
                key={memory.id}
                className={cn(
                  "group relative bg-slate-900/90 border rounded-2xl transition-all shadow-md",
                  memory.pinned
                    ? "border-amber-500/30 shadow-amber-500/5"
                    : "border-slate-800 hover:border-slate-700",
                  isDeleting && "border-red-500/40 bg-red-950/20"
                )}
              >
                {/* Pin indicator ribbon */}
                {memory.pinned && (
                  <div className="absolute -top-1.5 -right-1.5 z-10">
                    <div className="h-6 w-6 rounded-full bg-amber-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                      <Pin className="h-3 w-3 text-white" />
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-3">
                  {/* Category badge + source + timestamp */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "text-[11px] font-bold px-2.5 py-0.5 rounded-lg border flex items-center gap-1.5 shrink-0",
                          getCategoryColor(memory.category, "bg"),
                          getCategoryColor(memory.category, "text"),
                          getCategoryColor(memory.category, "border")
                        )}
                      >
                        <CategoryIcon category={memory.category} />
                        <span>{meta.label}</span>
                      </span>
                      {memory.source === "ai_inferred" && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1">
                          <MessageSquareText className="h-3 w-3" />
                          AI
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                      <Clock className="h-3 w-3" />
                      {formatDate(memory.updatedAt)}
                    </span>
                  </div>

                  {/* Content */}
                  {isEditing ? (
                    <div className="space-y-3 animate-fade-in">
                      <textarea
                        rows={3}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full p-3 rounded-xl bg-slate-950/80 border border-purple-500/40 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-all leading-relaxed"
                        autoFocus
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {MEMORY_CATEGORIES.map((cat) => (
                          <button
                            key={cat.value}
                            type="button"
                            onClick={() => setEditCategory(cat.value)}
                            className={cn(
                              "inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg border cursor-pointer transition-all",
                              editCategory === cat.value
                                ? "bg-purple-600/20 text-purple-300 border-purple-500/40"
                                : "text-slate-500 hover:text-slate-300 border-slate-800 hover:border-slate-700"
                            )}
                          >
                            <CategoryIcon category={cat.value} /> {cat.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSaveEdit}
                          disabled={
                            !editContent.trim() || updateMutation.isPending
                          }
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          Save
                        </button>
                      </div>
                    </div>
                  ) : isDeleting ? (
                    <div className="space-y-3 animate-fade-in">
                      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                        <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold text-red-300">
                            Delete this memory?
                          </p>
                          <p className="text-[11px] text-red-400/80 mt-0.5">
                            This action cannot be undone. The AI will no longer
                            have access to this information.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setDeletingId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
                        >
                          Keep
                        </button>
                        <button
                          onClick={() => deleteMutation.mutate(memory.id)}
                          disabled={deleteMutation.isPending}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-200 leading-relaxed">
                      {memory.content}
                    </p>
                  )}

                  {/* Action buttons (visible on hover for non-editing states) */}
                  {!isEditing && !isDeleting && (
                    <div className="flex items-center gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleTogglePin(memory.id)}
                        className={cn(
                          "p-1.5 rounded-lg text-xs transition-all cursor-pointer",
                          memory.pinned
                            ? "text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
                            : "text-slate-500 hover:text-amber-400 hover:bg-amber-500/10"
                        )}
                        title={memory.pinned ? "Unpin" : "Pin"}
                      >
                        {memory.pinned ? (
                          <PinOff className="h-3.5 w-3.5" />
                        ) : (
                          <Pin className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => handleStartEdit(memory)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 transition-all cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeletingId(memory.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>

                      <span className="ml-auto text-[10px] text-slate-600 flex items-center gap-1">
                        {memory.source === "user" ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <MessageSquareText className="h-3 w-3" />
                        )}
                        {memory.source === "user"
                          ? "Added by you"
                          : "AI inferred"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Category Overview */}
      {totalCount > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-purple-400" />
            Memory Distribution
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {categoryCounts
              .filter((c) => c.count > 0)
              .sort((a, b) => b.count - a.count)
              .map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setFilterCategory(cat.value)}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer",
                    filterCategory === cat.value
                      ? "border-purple-500/40 bg-purple-600/10"
                      : "border-slate-800 hover:border-slate-700 bg-slate-950/50"
                  )}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <CategoryIcon category={cat.value} />
                    <span>{cat.label}</span>
                  </span>
                  <span className="text-xs font-bold text-white bg-slate-800 px-2 py-0.5 rounded-md">
                    {cat.count}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Info note */}
      <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800/60 flex items-start gap-3">
        <div className="h-8 w-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
          <NotebookPen className="h-4 w-4 text-purple-400" />
        </div>
        <div>
          <p className="text-xs font-bold text-slate-300">
            How AI Memory Works
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
            Every memory you add is automatically included in AI prompts across
            Job Fit Analyzer, AI Chat, and job matching. The more context you
            provide, the more personalized and accurate the AI becomes — just
            like ChatGPT or Claude&#39;s memory feature. You can edit or delete any
            memory at any time.
          </p>
        </div>
      </div>
    </div>
  );
}
