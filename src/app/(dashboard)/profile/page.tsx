"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserProfile, DEFAULT_USER_PROFILE } from "@/types/profile";
import { SkillEditor } from "@/components/profile/skill-editor";
import { PersonalInfoCard } from "@/components/profile/personal-info-card";
import { EducationManager } from "@/components/profile/education-manager";
import { CertificationsManager } from "@/components/profile/certifications-manager";
import { LanguagesManager } from "@/components/profile/languages-manager";
import { MultiResumeUploader } from "@/components/profile/multi-resume-uploader";
import { Save, CheckCircle2, User, Code2, AlertCircle } from "lucide-react";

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
      // Sync languages array with languagesList if needed
      const synced = { ...updated };
      if (synced.languagesList && synced.languagesList.length > 0) {
        synced.languages = synced.languagesList.map((l) => l.language);
      }
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(synced)
      });
      return res.json();
    },
    onSuccess: (resData) => {
      setSaveSuccess(true);
      setRescoredCount(resData.rescoredCount || null);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      setTimeout(() => setSaveSuccess(false), 3500);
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
    <div className="max-w-5xl mx-auto p-6 space-y-8 animate-fade-in pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <User className="h-6 w-6 text-blue-400" />
            Job Profile, Credentials & Skills
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Personalize your education, qualifications, resume, languages, and skills matrix. The AI uses this entire profile to analyze job openings.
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

      {saveMutation.isError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
          <span>Failed to save profile changes. Please try again.</span>
        </div>
      )}

      {/* 1. Resume Upload & Indexer */}
      <section>
        <MultiResumeUploader
          resumes={profile.resumes || (profile.resume ? [profile.resume] : [])}
          activeResumeId={profile.activeResumeId || profile.resume?.id}
          onProfileUpdated={(updatedProfile, message) => {
            setProfile(updatedProfile);
            if (message) {
              setRescoredCount(null);
              setSaveSuccess(true);
              setTimeout(() => setSaveSuccess(false), 4500);
            }
            queryClient.invalidateQueries({ queryKey: ["profile"] });
            queryClient.invalidateQueries({ queryKey: ["jobs"] });
          }}
        />
      </section>

      {/* 2. Personal & Career Details */}
      <section>
        <PersonalInfoCard
          profile={profile}
          onChange={(updates) => setProfile({ ...profile, ...updates })}
        />
      </section>

      {/* 3. Skills Matrix Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Code2 className="h-5 w-5 text-indigo-400" />
            Technical Skills & Confidence Ratings
          </h2>
        </div>
        <SkillEditor
          skills={profile.skills}
          onChange={(skills) => setProfile({ ...profile, skills })}
        />
      </section>

      {/* 4. Educational Background */}
      <section>
        <EducationManager
          education={profile.education || []}
          onChange={(education) => setProfile({ ...profile, education })}
        />
      </section>

      {/* 5. Certifications & Qualifications */}
      <section>
        <CertificationsManager
          qualifications={profile.qualifications || []}
          onChange={(qualifications) => setProfile({ ...profile, qualifications })}
        />
      </section>

      {/* 6. Languages & Spoken Fluency */}
      <section>
        <LanguagesManager
          languages={profile.languagesList || []}
          onChange={(languagesList) => setProfile({ ...profile, languagesList })}
        />
      </section>

      {/* Bottom Sticky Floating Save Bar */}
      <div className="sticky bottom-6 z-20 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-bold shadow-2xl shadow-blue-500/40 border border-blue-400/40 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer backdrop-blur-md"
        >
          <Save className="h-4 w-4" />
          <span>{saveMutation.isPending ? "Saving Profile..." : "Save All Profile Changes"}</span>
        </button>
      </div>
    </div>
  );
}
