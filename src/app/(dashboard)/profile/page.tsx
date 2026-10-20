"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { SkillEditor } from "@/components/profile/skill-editor";
import { Save, CheckCircle2, User, Sparkles } from "lucide-react";

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [rescoredCount, setRescoredCount] = useState<number | null>(null);

  const { data, isLoading } = useQuery<{ profile: UserProfile }>({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await fetch("/api/profile");
      return res.json();
    }
  });

  useEffect(() => {
    if (data?.profile) {
      setProfile(data.profile);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (updated: UserProfile) => {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      });
      return res.json();
    },
    onSuccess: (resData) => {
      setSaveSuccess(true);
      setRescoredCount(resData.rescoredCount || null);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  });

  const handleSave = () => {
    saveMutation.mutate(profile);
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-3">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Loading your AI Job Profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <User className="h-6 w-6 text-blue-400" />
            Job Profile & Skills Matrix
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Configure your expertise and confidence ratings. The AI agent uses this to discover and rank opportunities.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              Saved! {rescoredCount ? `Rescored ${rescoredCount} jobs` : ""}
            </span>
          )}

          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saveMutation.isPending ? "Saving..." : "Save & Rescore Jobs"}</span>
          </button>
        </div>
      </div>

      {/* Skills Matrix Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            Skills & Confidence Ratings
          </h2>
        </div>
        <SkillEditor
          skills={profile.skills}
          onChange={(skills) => setProfile({ ...profile, skills })}
        />
      </section>
    </div>
  );
}
