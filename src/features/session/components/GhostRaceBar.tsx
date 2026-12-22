import { Ghost as GhostIcon } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { iconSize } from "@/constants/icons";
import { parseLocalIso, todayIso } from "@/lib/dates";
import { raceStatus, type Ghost } from "../lib/ghostRace";

export interface GhostRaceBarProps {
  ghost: Ghost;
  /** kg moved, or sets completed, so far — matching ghost.metric. */
  current: number;
}

function whenLabel(date: string): string {
  if (date === todayIso()) return "earlier today";
  return parseLocalIso(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "You vs last time" on the live workout: one bar, filled toward last run's total. */
export function GhostRaceBar({ ghost, current }: GhostRaceBarProps) {
  const status = raceStatus(ghost, current);
  const unit = ghost.metric === "kg" ? " kg" : " sets";
  const value = Math.max(0, Math.round(current));

  return (
    <div className="flex w-full flex-col gap-1.5 rounded-xl border border-border/60 bg-surface-elevated/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-foreground-secondary">
          <GhostIcon size={iconSize.xs} aria-hidden />
          Racing last time ({whenLabel(ghost.date)})
        </span>
        <span className="font-semibold tabular-nums">
          {status.beaten ? (
            <span className="text-brand">
              Ahead by {status.lead.toLocaleString("en-US")}
              {unit}
            </span>
          ) : (
            <>
              {value.toLocaleString("en-US")}
              <span className="text-foreground-secondary">
                {" "}
                / {ghost.target.toLocaleString("en-US")}
                {unit}
              </span>
            </>
          )}
        </span>
      </div>
      <ProgressBar
        value={status.share}
        max={1}
        size="sm"
        tone={status.beaten ? "brand" : "info"}
        aria-label={`${value} of last time's ${ghost.target}${unit}`}
      />
    </div>
  );
}
