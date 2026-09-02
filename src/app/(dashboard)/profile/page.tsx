"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { SkillEditor } from "@/components/profile/skill-editor";
import { Save, CheckCircle2, User, Sparkles, Sliders, Briefcase, MapPin, DollarSign, Globe } from "lucide-react";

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
            Configure your expertise, confidence ratings, and preferences. The AI agent uses this to discover and rank opportunities.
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

      {/* Preferences Section */}
      <section className="p-6 rounded-2xl bg-[#0c1222]/90 border border-slate-800 space-y-6">
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <Sliders className="h-5 w-5 text-blue-400" />
          Job Preferences & Criteria
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Preferred Job Titles */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5 text-blue-400" />
              Target Job Titles (Comma separated)
            </label>
            <input
              type="text"
              value={profile.preferredTitles.join(", ")}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  preferredTitles: e.target.value.split(",").map((t) => t.trim()).filter(Boolean)
                })
              }
              placeholder="e.g. Frontend Engineer, Full Stack Developer, React Engineer"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Years of Experience & Seniority */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Years of Experience</label>
              <input
                type="number"
                min="0"
                max="25"
                value={profile.yearsOfExperience}
                onChange={(e) => setProfile({ ...profile, yearsOfExperience: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Seniority Level</label>
              <select
                value={profile.seniorityLevel}
                onChange={(e) => setProfile({ ...profile, seniorityLevel: e.target.value as any })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="junior">Junior</option>
                <option value="mid">Mid-level</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead / Staff</option>
                <option value="principal">Principal</option>
              </select>
            </div>
          </div>

          {/* Remote Preference */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              Work Arrangement Preference
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["remote", "hybrid", "onsite"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setProfile({ ...profile, remotePreference: mode })}
                  className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all cursor-pointer ${
                    profile.remotePreference === mode
                      ? "bg-blue-600/20 text-blue-400 border-blue-500/40"
                      : "bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-900"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Expected Salary Range */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
              Expected Annual Salary Range (USD)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min ($)"
                value={profile.expectedSalaryMin || ""}
                onChange={(e) => setProfile({ ...profile, expectedSalaryMin: Number(e.target.value) || undefined })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <input
                type="number"
                placeholder="Max ($)"
                value={profile.expectedSalaryMax || ""}
                onChange={(e) => setProfile({ ...profile, expectedSalaryMax: Number(e.target.value) || undefined })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Preferred Countries */}
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-indigo-400" />
              Target Countries & Regions (Comma separated)
            </label>
            <input
              type="text"
              value={profile.preferredCountries.join(", ")}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  preferredCountries: e.target.value.split(",").map((c) => c.trim()).filter(Boolean)
                })
              }
              placeholder="e.g. United States, Germany, United Kingdom, Canada, Remote / Worldwide"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Save Footer */}
        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saveMutation.isPending ? "Saving..." : "Save Profile"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
