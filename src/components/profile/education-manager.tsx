"use client";

import { useState } from "react";
import { UserEducation } from "@/types/profile";
import { GraduationCap, Plus, Trash2, Calendar, Award } from "lucide-react";

interface EducationManagerProps {
  education: UserEducation[];
  onChange: (education: UserEducation[]) => void;
}

export function EducationManager({ education, onChange }: EducationManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newDegree, setNewDegree] = useState("");
  const [newInstitution, setNewInstitution] = useState("");
  const [newField, setNewField] = useState("");
  const [newStartYear, setNewStartYear] = useState("");
  const [newEndYear, setNewEndYear] = useState("");
  const [newGrade, setNewGrade] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDegree.trim() || !newInstitution.trim()) return;

    const newItem: UserEducation = {
      id: `edu-${Date.now()}`,
      degree: newDegree.trim(),
      institution: newInstitution.trim(),
      fieldOfStudy: newField.trim() || undefined,
      startYear: newStartYear.trim() || undefined,
      endYear: newEndYear.trim() || undefined,
      grade: newGrade.trim() || undefined,
      description: newDesc.trim() || undefined
    };

    onChange([...education, newItem]);
    // Reset form
    setNewDegree("");
    setNewInstitution("");
    setNewField("");
    setNewStartYear("");
    setNewEndYear("");
    setNewGrade("");
    setNewDesc("");
    setIsAdding(false);
  };

  const handleRemove = (id: string) => {
    onChange(education.filter((item) => item.id !== id));
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Educational Background</h3>
            <p className="text-xs text-slate-400">Degrees, academic institutions, and graduation timelines</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-semibold transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{isAdding ? "Cancel" : "Add Education"}</span>
        </button>
      </div>

      {/* Add Education Form */}
      {isAdding && (
        <form onSubmit={handleAdd} className="p-4 rounded-xl bg-slate-950/70 border border-purple-500/30 space-y-4 animate-fade-in">
          <h4 className="text-xs font-bold uppercase tracking-wider text-purple-300">New Academic Degree</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Degree / Diploma *</label>
              <input
                type="text"
                required
                value={newDegree}
                onChange={(e) => setNewDegree(e.target.value)}
                placeholder="e.g. B.Sc. in Computer Science"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">University / College *</label>
              <input
                type="text"
                required
                value={newInstitution}
                onChange={(e) => setNewInstitution(e.target.value)}
                placeholder="e.g. University of Dhaka"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Major / Field of Study</label>
              <input
                type="text"
                value={newField}
                onChange={(e) => setNewField(e.target.value)}
                placeholder="e.g. Software Systems & AI"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-300 mb-1 font-medium">Start Year</label>
                <input
                  type="text"
                  value={newStartYear}
                  onChange={(e) => setNewStartYear(e.target.value)}
                  placeholder="2020"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1 font-medium">End Year / Expected</label>
                <input
                  type="text"
                  value={newEndYear}
                  onChange={(e) => setNewEndYear(e.target.value)}
                  placeholder="2024"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">CGPA / Grade (Optional)</label>
              <input
                type="text"
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                placeholder="e.g. 3.80 / 4.00"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Key Highlights / Thesis</label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="e.g. Focused on distributed systems and algorithms"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-500/20 transition-all cursor-pointer"
            >
              Save Degree
            </button>
          </div>
        </form>
      )}

      {/* List of Degrees */}
      {education.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-slate-800 rounded-xl">
          <GraduationCap className="h-8 w-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-400">No education entries added</p>
          <p className="text-xs text-slate-500 mt-1">Add your degree to improve AI matching with academic criteria.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {education.map((item, idx) => (
            <div
              key={item.id || `edu-${idx}`}
              className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 flex items-start justify-between gap-4 transition-all group"
            >
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-white group-hover:text-purple-300 transition-colors">
                    {item.degree}
                  </h4>
                  {item.grade && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                      <Award className="h-3 w-3" />
                      {item.grade}
                    </span>
                  )}
                </div>

                <p className="text-xs font-semibold text-slate-300">
                  {item.institution} {item.fieldOfStudy ? `• ${item.fieldOfStudy}` : ""}
                </p>

                {(item.startYear || item.endYear) && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-500" />
                    {item.startYear ? `${item.startYear} - ` : ""}{item.endYear || "Present"}
                  </p>
                )}

                {item.description && (
                  <p className="text-xs text-slate-400 mt-1">
                    {item.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                title="Remove education"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
