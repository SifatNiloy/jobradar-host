"use client";

import { useState } from "react";
import { UserQualification } from "@/types/profile";
import { BadgeCheck, Plus, Trash2, ExternalLink } from "lucide-react";

interface CertificationsManagerProps {
  qualifications: UserQualification[];
  onChange: (qualifications: UserQualification[]) => void;
}

export function CertificationsManager({ qualifications, onChange }: CertificationsManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newIssuer, setNewIssuer] = useState("");
  const [newYear, setNewYear] = useState("");
  const [newUrl, setNewUrl] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newIssuer.trim()) return;

    const newItem: UserQualification = {
      id: `qual-${Date.now()}`,
      title: newTitle.trim(),
      issuer: newIssuer.trim(),
      issueYear: newYear.trim() || undefined,
      credentialUrl: newUrl.trim() || undefined
    };

    onChange([...qualifications, newItem]);
    setNewTitle("");
    setNewIssuer("");
    setNewYear("");
    setNewUrl("");
    setIsAdding(false);
  };

  const handleRemove = (id: string) => {
    onChange(qualifications.filter((item) => item.id !== id));
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <BadgeCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Certifications & Qualifications</h3>
            <p className="text-xs text-slate-400">Industry certificates, cloud accreditations, and verified credentials</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{isAdding ? "Cancel" : "Add Certification"}</span>
        </button>
      </div>

      {/* Add Form */}
      {isAdding && (
        <form onSubmit={handleAdd} className="p-4 rounded-xl bg-slate-950/70 border border-cyan-500/30 space-y-4 animate-fade-in">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">New Certification</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Certificate Name *</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. AWS Certified Solutions Architect"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Issuing Organization *</label>
              <input
                type="text"
                required
                value={newIssuer}
                onChange={(e) => setNewIssuer(e.target.value)}
                placeholder="e.g. Amazon Web Services, Meta, Coursera"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Year Issued</label>
              <input
                type="text"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="2023"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1 font-medium">Credential Verification Link</label>
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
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
              className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
            >
              Save Certificate
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {qualifications.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-800 rounded-xl">
          <BadgeCheck className="h-7 w-7 text-slate-600 mx-auto mb-1.5" />
          <p className="text-sm font-semibold text-slate-400">No certifications listed</p>
          <p className="text-xs text-slate-500 mt-0.5">Certifications signal specialized proficiency to AI scoring.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {qualifications.map((item, idx) => (
            <div
              key={item.id || `qual-${idx}`}
              className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 flex items-start justify-between gap-3 transition-all group"
            >
              <div className="space-y-1 min-w-0">
                <h4 className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                  {item.title}
                </h4>
                <p className="text-[11px] text-slate-400 truncate">
                  {item.issuer} {item.issueYear ? `• ${item.issueYear}` : ""}
                </p>
                {item.credentialUrl && (
                  <a
                    href={item.credentialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-cyan-400 hover:underline flex items-center gap-1 mt-0.5 inline-block"
                  >
                    Verify Credential <ExternalLink className="h-2.5 w-2.5 inline" />
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item.id)}
                className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                title="Remove certificate"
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
