"use client";

import { getTeamVisualMeta } from "@/lib/tournament/teams";
import { cn } from "@/lib/utils";

interface TeamCrestProps {
  teamName: string | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function TeamCrest({
  teamName,
  size = "md",
  className,
}: TeamCrestProps) {
  if (!teamName) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-900/60 font-mono font-bold text-slate-500",
          size === "sm" && "h-7 w-7 text-[10px]",
          size === "md" && "h-9 w-9 text-xs",
          size === "lg" && "h-12 w-12 text-sm",
          className
        )}
      >
        ?
      </div>
    );
  }

  const meta = getTeamVisualMeta(teamName);

  return (
    <div
      title={`${meta.name} (${meta.league})`}
      style={{
        background: `linear-gradient(135deg, ${meta.primaryColor}, ${meta.secondaryColor})`,
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-lg border border-white/20 font-mono font-extrabold tracking-tighter text-white shadow-md",
        size === "sm" && "h-7 w-7 text-[10px]",
        size === "md" && "h-9 w-9 text-xs",
        size === "lg" && "h-12 w-12 text-sm",
        className
      )}
    >
      <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
        {meta.shortName}
      </span>
    </div>
  );
}
