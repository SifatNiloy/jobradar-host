"use client";

import { useState } from "react";
import { UserSkill } from "@/types/profile";
import { Plus, Trash2, Award } from "lucide-react";

interface SkillEditorProps {
  skills: UserSkill[];
  onChange: (skills: UserSkill[]) => void;
}

const COMMON_SKILL_SUGGESTIONS = [
  "React.js", "Next.js", "TypeScript", "JavaScript", "Node.js", "Tailwind CSS",
  "PostgreSQL", "MongoDB", "Docker", "AWS", "GraphQL", "Python", "Redis",
  "React Native", "Vue.js", "Go", "Git", "REST APIs", "Kubernetes", "Linux"
];

export function SkillEditor({ skills, onChange }: SkillEditorProps) {
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillConfidence, setNewSkillConfidence] = useState(8);
  const [newSkillCategory] = useState("Frontend");

  const handleAddSkill = (nameToAdd?: string) => {
    const name = (nameToAdd || newSkillName).trim();
    if (!name) return;

    if (skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      return;
    }

    const newSkill: UserSkill = {
      id: "sk-" + Math.random().toString(36).substring(2, 7),
      name,
      confidence: newSkillConfidence,
      category: newSkillCategory,
      sortOrder: skills.length + 1
    };

    onChange([...skills, newSkill]);
    setNewSkillName("");
  };

  const handleRemoveSkill = (identifier: string, index: number) => {
    onChange(skills.filter((s, idx) => (s.id ? s.id !== identifier : idx !== index)));
  };

  const handleConfidenceChange = (identifier: string, confidence: number, index: number) => {
    onChange(
      skills.map((s, idx) => {
        const matches = s.id ? s.id === identifier : idx === index;
        return matches ? { ...s, confidence } : s;
      })
    );
  };

  const unusedSuggestions = COMMON_SKILL_SUGGESTIONS.filter(
    (sug) => !skills.some((s) => s.name.toLowerCase() === sug.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Add Skill Input Form */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
          <Plus className="h-4 w-4 text-blue-400" />
          Add New Skill & Confidence Level
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="text-xs text-slate-400 block mb-1">Skill / Technology</label>
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="e.g. Next.js, PostgreSQL, Docker"
              onKeyDown={(e) => e.key === "Enter" && handleAddSkill()}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="text-xs text-slate-400 block mb-1">
              Proficiency / Confidence: <span className="text-emerald-400 font-bold">{newSkillConfidence}/10</span>
            </label>
            <div className="flex items-center gap-2 pt-1.5">
              <input
                type="range"
                min="1"
                max="10"
                value={newSkillConfidence}
                onChange={(e) => setNewSkillConfidence(Number(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              onClick={() => handleAddSkill()}
              className="w-full px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Skill
            </button>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        {unusedSuggestions.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80">
            <span className="text-xs text-slate-400 block mb-2 font-medium">Quick Suggestions (Click to Add):</span>
            <div className="flex flex-wrap gap-1.5">
              {unusedSuggestions.slice(0, 10).map((sug) => (
                <button
                  key={sug}
                  onClick={() => handleAddSkill(sug)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/70 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-slate-400" />
                  {sug}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Current Skills List */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-400" />
            Your Skills Matrix ({skills.length})
          </h3>
          <span className="text-xs text-slate-400">Higher confidence = Higher AI match weighting</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {skills.map((skill, idx) => {
            const skillKey = skill.id || `sk-${skill.name || "item"}-${idx}`;
            const confColor =
              skill.confidence >= 8
                ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                : skill.confidence >= 6
                ? "text-blue-400 border-blue-500/30 bg-blue-500/10"
                : "text-amber-400 border-amber-500/30 bg-amber-500/10";

            return (
              <div
                key={skillKey}
                className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-4 shadow-sm"
              >
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold text-slate-200 text-sm">{skill.name}</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold border ${confColor}`}>
                      {skill.confidence}/10
                    </span>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={skill.confidence}
                    onChange={(e) => handleConfidenceChange(skill.id || skill.name, Number(e.target.value), idx)}
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill.id || skill.name, idx)}
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Remove skill"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
