import { JobMatchResult } from "@/types/job";
import { Check, HelpCircle, X, Zap, MapPin, Briefcase, Award, TrendingUp, Cpu, Bot } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface MatchBreakdownProps {
  match?: JobMatchResult | null;
}

export function MatchBreakdown({ match }: MatchBreakdownProps) {
  const { data: aiStatus } = useQuery<{
    provider: string;
    providerName: string;
    model: string;
    displayName: string;
  }>({
    queryKey: ["ai-status"],
    queryFn: async () => {
      const res = await fetch("/api/ai/status");
      if (!res.ok) throw new Error("Failed to load AI status");
      return res.json();
    },
    staleTime: 60000,
  });

  if (!match) {
    return (
      <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400">
        AI match analysis pending for this job.
      </div>
    );
  }

  const isGemini = aiStatus?.provider === "gemini";
  const isOllama = aiStatus?.provider === "ollama";
  const badgeTitle = isGemini
    ? `Google AI Studio Insight (${aiStatus.displayName})`
    : isOllama
    ? `Local AI Agent Insight (${aiStatus.displayName})`
    : `AI Match Analysis & Skill Breakdown`;

  return (
    <div className="space-y-4">
      {/* AI Summary Box */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-slate-900 border border-blue-500/20">
        <div className="flex items-center gap-2 text-xs font-semibold text-blue-400 mb-1.5">
          {isGemini ? (
            <Zap className="h-4 w-4 text-cyan-400" />
          ) : isOllama ? (
            <Cpu className="h-4 w-4 text-emerald-400" />
          ) : (
            <Bot className="h-4 w-4 text-blue-400" />
          )}
          <span>{badgeTitle}</span>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          {match.aiExplanation}
        </p>
      </div>

      {/* Component Scores Progress Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5 text-blue-400" /> Skills</span>
            <span className="font-bold text-slate-200">{match.skillScore}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${match.skillScore}%` }} />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5 text-indigo-400" /> Experience</span>
            <span className="font-bold text-slate-200">{match.experienceScore}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${match.experienceScore}%` }} />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-emerald-400" /> Location</span>
            <span className="font-bold text-slate-200">{match.locationScore}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${match.locationScore}%` }} />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span className="flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5 text-cyan-400" /> Preference</span>
            <span className="font-bold text-slate-200">{match.preferenceScore}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${match.preferenceScore}%` }} />
          </div>
        </div>
      </div>

      {/* Skill Breakdown Lists */}
      <div className="space-y-3 pt-2">
        {/* Strong Matches */}
        {match.strongMatches && match.strongMatches.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5 mb-1.5">
              <Check className="h-3.5 w-3.5" />
              <span>Strong Match ({match.strongMatches.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {match.strongMatches.map((skill, sIdx) => (
                <span
                  key={`${skill}-${sIdx}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 flex items-center gap-1"
                >
                  <Check className="h-3 w-3 text-emerald-400" />
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Partial Matches */}
        {match.partialMatches && match.partialMatches.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5 mb-1.5">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Partial / Related Match ({match.partialMatches.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {match.partialMatches.map((skill, sIdx) => (
                <span
                  key={`${skill}-${sIdx}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1"
                >
                  ~ {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Missing Skills */}
        {match.missingSkills && match.missingSkills.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-rose-400 flex items-center gap-1.5 mb-1.5">
              <X className="h-3.5 w-3.5" />
              <span>Skill Gaps ({match.missingSkills.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {match.missingSkills.map((skill, sIdx) => (
                <span
                  key={`${skill}-${sIdx}`}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20 flex items-center gap-1"
                >
                  <X className="h-3 w-3 text-rose-400" />
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
