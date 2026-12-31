import Link from "next/link";
import { Activity, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";
import { cn } from "@/lib/utils";
import { loadStatusLabels, type LoadStatus, type TrainingLoad } from "@/lib/trainingLoad";

const statusTone: Record<LoadStatus, string> = {
  baseline: "bg-white/[0.06] text-foreground-secondary",
  fresh: "bg-info/15 text-info",
  balanced: "bg-brand/15 text-brand",
  building: "bg-warning/15 text-warning",
  high: "bg-danger/15 text-danger",
};

export interface TrainingLoadCardProps {
  load: TrainingLoad;
  /** Compact = the Insights summary that links to the full screen. */
  href?: string;
  /** Off where a section label above already names the card. */
  titled?: boolean;
  className?: string;
}

/** 0 t, 4.2 t, 18 t: one decimal only while it still means something. */
function tonnes(kg: number): string {
  const t = kg / 1000;
  if (t === 0) return "0 t";
  return `${t < 10 ? t.toFixed(1) : Math.round(t)} t`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-surface-elevated/60 px-2 py-3">
      <dt className="whitespace-nowrap text-[11px] leading-none text-foreground-secondary">{label}</dt>
      <dd className="font-display text-base font-bold leading-tight tabular-nums">{value}</dd>
    </div>
  );
}

/** This week's training stress against the athlete's own baseline. */
export function TrainingLoadCard({ load, href, titled = true, className }: TrainingLoadCardProps) {
  // Nothing lifted in five weeks: a row of zeros adds nothing to the headline.
  const hasNumbers = load.weekVolumeKg > 0 || (load.baselineWeeklyVolumeKg ?? 0) > 0;
  const badge = (
    <span
      className={cn(
        "shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        statusTone[load.status],
      )}
    >
      {loadStatusLabels[load.status]}
    </span>
  );

  const body = (
    <>
      {titled ? (
        // Narrow screens with large text: the badge drops below the title, whole.
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-foreground">
              <Activity size={iconSize.sm} aria-hidden />
            </span>
            <h3 className="whitespace-nowrap text-sm font-bold">Training load</h3>
          </div>
          {badge}
        </div>
      ) : (
        <div className="flex">{badge}</div>
      )}
      <div className="flex flex-col gap-1">
        <p className="font-semibold leading-snug">{load.headline}</p>
        <p className="text-sm text-foreground-secondary">{load.advice}</p>
      </div>
      {hasNumbers && (
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat label="This week" value={tonnes(load.weekVolumeKg)} />
          <Stat
            label="4-wk avg"
            value={load.baselineWeeklyVolumeKg !== null ? tonnes(load.baselineWeeklyVolumeKg) : "—"}
          />
          <Stat
            label="In a row"
            value={`${load.consecutiveTrainingDays} ${load.consecutiveTrainingDays === 1 ? "day" : "days"}`}
          />
        </dl>
      )}
    </>
  );

  if (!href) {
    return <Card padding="md" className={cn("flex flex-col gap-3", className)}>{body}</Card>;
  }
  return (
    <Link href={href} className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60">
      <Card padding="md" className={cn("flex flex-col gap-3 transition-colors hover:border-white/[0.14]", className)}>
        {body}
        <span className="flex items-center gap-1 text-xs font-semibold text-foreground-secondary">
          How load is measured
          <ChevronRight size={iconSize.xs} aria-hidden />
        </span>
      </Card>
    </Link>
  );
}
