import { cn } from "@/lib/utils";

interface MatchBadgeProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  status?: "ELIGIBLE" | "STRETCH" | "GAP";
  verdict?: string;
}

export function MatchBadge({ score, size = "md", showLabel = true, status, verdict }: MatchBadgeProps) {
  let colorStyles = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  let label = "Top Match";
  let barColor = "bg-emerald-500";

  const isMismatch = verdict?.toLowerCase().includes("mismatch") || false;
  const isGap = status === "GAP" || score < 50;

  if (isMismatch) {
    colorStyles = "bg-rose-500/15 text-rose-400 border-rose-500/30";
    label = "Role Mismatch";
    barColor = "bg-rose-500";
  } else if (isGap) {
    colorStyles = "bg-slate-500/20 text-slate-300 border-slate-600/40";
    label = "Low Match";
    barColor = "bg-slate-500";
  } else if (status === "STRETCH" || (score >= 50 && score < 70)) {
    colorStyles = "bg-amber-500/15 text-amber-400 border-amber-500/30";
    label = "Partial Match";
    barColor = "bg-amber-400";
  } else if (score >= 85) {
    colorStyles = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    label = "Top Match";
    barColor = "bg-emerald-400";
  } else {
    colorStyles = "bg-blue-500/15 text-blue-400 border-blue-500/30";
    label = "Strong Match";
    barColor = "bg-blue-400";
  }

  if (size === "sm") {
    return (
      <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1", colorStyles)}>
        <span className="font-bold">{score}%</span>
        {showLabel && <span className="text-[10px] opacity-80">{label}</span>}
      </span>
    );
  }

  if (size === "lg") {
    return (
      <div className={cn("p-4 rounded-2xl border flex flex-col items-center justify-center text-center", colorStyles)}>
        <div className="text-4xl font-extrabold tracking-tight">{score}%</div>
        <div className="text-xs font-semibold uppercase tracking-wider mt-1 opacity-90">{label}</div>
        <div className="w-full bg-slate-800/80 rounded-full h-2 mt-3 overflow-hidden border border-slate-700/50">
          <div className={cn("h-full rounded-full transition-all duration-500", barColor)} style={{ width: `${score}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("px-3 py-1.5 rounded-xl border flex items-center gap-2", colorStyles)}>
      <div className="w-8 h-8 rounded-lg bg-slate-900/60 flex items-center justify-center font-bold text-xs border border-white/10">
        {score}%
      </div>
      {showLabel && (
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider leading-none opacity-70">AI Match</span>
          <span className="text-xs font-semibold leading-tight">{label}</span>
        </div>
      )}
    </div>
  );
}
