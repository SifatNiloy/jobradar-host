"use client";

import { useState } from "react";
import { UserLanguage } from "@/types/profile";
import { Languages, Plus, Trash2 } from "lucide-react";

interface LanguagesManagerProps {
  languages: UserLanguage[];
  onChange: (languages: UserLanguage[]) => void;
}

const PROFICIENCY_OPTIONS: UserLanguage["proficiency"][] = [
  "Native / Bilingual",
  "Fluent / Professional",
  "Conversational",
  "Basic"
];

const QUICK_LANGS = ["English", "Bengali", "Spanish", "German", "French", "Japanese", "Mandarin", "Arabic"];

export function LanguagesManager({ languages, onChange }: LanguagesManagerProps) {
  const [langInput, setLangInput] = useState("");
  const [proficiencyInput, setProficiencyInput] = useState<UserLanguage["proficiency"]>("Fluent / Professional");

  const handleAdd = (langName?: string) => {
    const targetLang = (langName || langInput).trim();
    if (!targetLang) return;

    if (languages.some((l) => l.language.toLowerCase() === targetLang.toLowerCase())) {
      setLangInput("");
      return;
    }

    const newItem: UserLanguage = {
      id: `lang-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      language: targetLang,
      proficiency: proficiencyInput
    };

    onChange([...languages, newItem]);
    setLangInput("");
  };

  const handleRemove = (id: string) => {
    onChange(languages.filter((l) => l.id !== id));
  };

  const handleProficiencyChange = (id: string, newProf: UserLanguage["proficiency"]) => {
    onChange(
      languages.map((l) => (l.id === id ? { ...l, proficiency: newProf } : l))
    );
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Languages className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Languages & Fluency</h3>
            <p className="text-xs text-slate-400">Communication languages evaluated for worldwide and regional roles</p>
          </div>
        </div>
      </div>

      {/* Add Language Form */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          type="text"
          value={langInput}
          onChange={(e) => setLangInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="e.g. English, Bengali, Spanish..."
          className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />

        <select
          value={proficiencyInput}
          onChange={(e) => setProficiencyInput(e.target.value as any)}
          className="px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
        >
          {PROFICIENCY_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => handleAdd()}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Language</span>
        </button>
      </div>

      {/* Quick Suggestions */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-500 font-medium mr-1">Quick Add:</span>
        {QUICK_LANGS.filter(
          (ql) => !languages.some((l) => l.language.toLowerCase() === ql.toLowerCase())
        ).slice(0, 5).map((ql) => (
          <button
            key={ql}
            type="button"
            onClick={() => handleAdd(ql)}
            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-950 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-300 border border-slate-800 transition-colors cursor-pointer"
          >
            + {ql}
          </button>
        ))}
      </div>

      {/* Language Pills / Rows */}
      {languages.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-800 rounded-xl">
          <p className="text-xs text-slate-500">No languages listed. Add your primary spoken languages above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {languages.map((item, idx) => (
            <div
              key={item.id || `lang-${idx}`}
              className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 flex items-center justify-between gap-2 transition-all"
            >
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">{item.language}</span>
                <select
                  value={item.proficiency}
                  onChange={(e) => handleProficiencyChange(item.id, e.target.value as any)}
                  className="text-[10px] bg-transparent text-emerald-400 font-medium focus:outline-none cursor-pointer border-none p-0 mt-0.5"
                >
                  {PROFICIENCY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} className="bg-slate-900 text-white">
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                title="Remove language"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
