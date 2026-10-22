"use client";

import { UserProfile } from "@/types/profile";
import { User, MapPin, Briefcase, Globe, Clock, Link2, Code2 } from "lucide-react";

interface PersonalInfoCardProps {
  profile: UserProfile;
  onChange: (updated: Partial<UserProfile>) => void;
}

export function PersonalInfoCard({ profile, onChange }: PersonalInfoCardProps) {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Personal & Career Details</h3>
            <p className="text-xs text-slate-400">Your headline, location, and seniority used for AI job matching</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Full Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
          <input
            type="text"
            value={profile.name || ""}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Alex Morgan"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {/* Professional Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Headline / Target Title</label>
          <input
            type="text"
            value={profile.title || ""}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="e.g. Full Stack Software Engineer"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {/* Current Location */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-blue-400" />
            Current Location
          </label>
          <input
            type="text"
            value={profile.currentLocation || ""}
            onChange={(e) => onChange({ currentLocation: e.target.value })}
            placeholder="e.g. Dhaka, Bangladesh"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {/* Email */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
          <input
            type="email"
            value={profile.email || ""}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="alex@example.com"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        {/* Years of Experience */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
            <Briefcase className="h-3.5 w-3.5 text-emerald-400" />
            Years of Experience
          </label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              max={30}
              value={profile.yearsOfExperience ?? 2}
              onChange={(e) => onChange({ yearsOfExperience: Math.max(0, parseInt(e.target.value) || 0) })}
              className="w-24 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white font-mono text-center focus:outline-none focus:border-blue-500 transition-all"
            />
            <span className="text-xs text-slate-400">
              Years in commercial / software engineering
            </span>
          </div>
        </div>

        {/* Seniority Level */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Seniority Classification</label>
          <select
            value={profile.seniorityLevel || "junior"}
            onChange={(e) => onChange({ seniorityLevel: e.target.value as any })}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
          >
            <option value="junior">Junior (0 - 2 years)</option>
            <option value="mid">Mid-Level (3 - 5 years)</option>
            <option value="senior">Senior (5 - 8 years)</option>
            <option value="lead">Lead / Principal (8+ years)</option>
          </select>
        </div>

        {/* Remote Preference */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Work Arrangement</label>
          <select
            value={profile.remotePreference || "remote"}
            onChange={(e) => onChange({ remotePreference: e.target.value as any })}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white focus:outline-none focus:border-blue-500 transition-all cursor-pointer"
          >
            <option value="remote">Remote Only</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-Site</option>
            <option value="any">Flexible / Any</option>
          </select>
        </div>

        {/* Notice Period */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            Availability / Notice Period
          </label>
          <input
            type="text"
            value={profile.noticePeriod || ""}
            onChange={(e) => onChange({ noticePeriod: e.target.value })}
            placeholder="e.g. Immediate / 2 weeks"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>
      </div>

      {/* Professional Bio */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Professional Bio & Career Objective</label>
        <textarea
          rows={3}
          value={profile.bio || ""}
          onChange={(e) => onChange({ bio: e.target.value })}
          placeholder="Brief summary of your technical background, passions, and achievements..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all resize-none"
        />
      </div>

      {/* Social / Portfolio Links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1 flex items-center gap-1.5">
            <Link2 className="h-3 w-3 text-sky-400" />
            LinkedIn Profile
          </label>
          <input
            type="url"
            value={profile.linkedinUrl || ""}
            onChange={(e) => onChange({ linkedinUrl: e.target.value })}
            placeholder="https://linkedin.com/in/..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1 flex items-center gap-1.5">
            <Code2 className="h-3 w-3 text-slate-200" />
            GitHub Profile
          </label>
          <input
            type="url"
            value={profile.githubUrl || ""}
            onChange={(e) => onChange({ githubUrl: e.target.value })}
            placeholder="https://github.com/..."
            className="w-full px-3 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-400 mb-1 flex items-center gap-1.5">
            <Globe className="h-3 w-3 text-emerald-400" />
            Portfolio Website
          </label>
          <input
            type="url"
            value={profile.portfolioUrl || ""}
            onChange={(e) => onChange({ portfolioUrl: e.target.value })}
            placeholder="https://yourportfolio.dev"
            className="w-full px-3 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>
    </div>
  );
}
