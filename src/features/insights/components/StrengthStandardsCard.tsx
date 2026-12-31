"use client";

import Link from "next/link";
import { Award, ChevronRight, Dumbbell, Scale } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";
import { bestE1rmByExercise } from "@/lib/prEngine";
import {
  evaluateLift,
  standardsFor,
  TIER_COLORS,
  TIER_LABELS,
  TIER_ORDER,
} from "@/lib/strengthStandards";
import { cn } from "@/lib/utils";
import type { Ledger } from "@/types/ledger";

export interface StrengthStandardsCardProps {
  ledger: Ledger;
}

/**
 * The Big 4 against bodyweight standards — only from lifts actually
 * logged, against the athlete's actual latest weigh-in. Missing inputs get
 * an honest prompt, never a made-up default.
 */
export function StrengthStandardsCard({ ledger }: StrengthStandardsCardProps) {
  const latest = [...ledger.weighIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const bodyweight = latest?.weightKg ?? null;
  const best = bestE1rmByExercise(ledger.sessions);
  const lifts = standardsFor(ledger.profile.sex).map((benchmark) => {
    const e1rm = best.get(benchmark.exerciseId);
    return {
      benchmark,
      evaluation: e1rm && bodyweight ? evaluateLift(benchmark, e1rm, bodyweight) : null,
    };
  });
  const rated = lifts.flatMap((lift) => (lift.evaluation ? [lift.evaluation] : []));
  const overall =
    rated.length > 0
      ? TIER_ORDER[
          Math.round(
            rated.reduce((sum, lift) => sum + TIER_ORDER.indexOf(lift.currentTier), 0) /
              rated.length,
          )
        ]!
      : null;

  return (
    <Card padding="md" className="flex flex-col gap-4">
      {/* The section label above names the card; this says what it measures. */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
            <Award size={iconSize.sm} aria-hidden />
          </span>
          <p className="text-sm font-semibold leading-snug">
            {bodyweight
              ? `Big 4 estimated 1RM vs. your ${bodyweight} kg bodyweight`
              : "Big 4 vs. your bodyweight"}
          </p>
        </div>
        {overall && (
          <div className="shrink-0 text-right">
            <p className={cn("text-sm font-bold", TIER_COLORS[overall].text)}>{TIER_LABELS[overall]}</p>
            <p className="text-[11px] text-foreground-secondary">
              {rated.length === lifts.length ? "Overall" : `From ${rated.length} of ${lifts.length} lifts`}
            </p>
          </div>
        )}
      </div>

      {!bodyweight ? (
        <Link
          href="/profile/body"
          className="flex items-center gap-3 rounded-xl border border-border/60 bg-surface-elevated/50 p-3 text-sm hover:bg-surface-elevated"
        >
          <Scale size={iconSize.sm} className="text-brand" aria-hidden />
          <span className="flex-1">Add your bodyweight to rate your lifts.</span>
          <ChevronRight size={iconSize.xs} className="text-foreground-secondary" aria-hidden />
        </Link>
      ) : (
        // Every tile has the same three rows (name, number, tier), so logged
        // and unlogged lifts line up instead of leaving holes.
        <div className="grid grid-cols-2 gap-2.5">
          {lifts.map(({ benchmark, evaluation }) => (
            <div
              key={benchmark.exerciseId}
              className={cn(
                "flex min-w-0 flex-col gap-2 rounded-xl p-3",
                evaluation
                  ? "border border-border/40 bg-surface-elevated/70"
                  : "border border-dashed border-white/[0.1]",
              )}
            >
              <span className="text-xs font-semibold leading-tight" title={benchmark.exerciseName}>
                {benchmark.shortName}
              </span>
              {evaluation ? (
                <>
                  <div className="flex flex-col">
                    <span className="flex items-baseline gap-1">
                      <span className="font-display text-xl font-bold leading-none tabular-nums">
                        {evaluation.oneRepMaxKg}
                      </span>
                      <span className="text-xs text-foreground-secondary">kg</span>
                    </span>
                    <span className="mt-1 text-[11px] tabular-nums text-foreground-secondary">
                      {evaluation.ratio}× bodyweight
                    </span>
                  </div>
                  <span
                    className={cn(
                      "self-start rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      TIER_COLORS[evaluation.currentTier].text,
                      TIER_COLORS[evaluation.currentTier].bg,
                      TIER_COLORS[evaluation.currentTier].border,
                    )}
                  >
                    {TIER_LABELS[evaluation.currentTier]}
                  </span>
                </>
              ) : (
                <>
                  <div className="flex flex-col">
                    <span className="font-display text-xl font-bold leading-none text-foreground-muted">—</span>
                    <span className="mt-1 text-[11px] text-foreground-secondary">Not logged yet</span>
                  </div>
                  <span className="self-start text-[10px] font-semibold uppercase tracking-wider text-foreground-muted">
                    Unrated
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <Link
        href="/insights/strength"
        className="flex items-center justify-between rounded-xl border border-border/50 bg-surface-elevated/50 px-3 py-2 text-xs font-semibold transition-colors hover:bg-surface-elevated hover:text-brand"
      >
        <span className="flex items-center gap-2">
          <Dumbbell size={iconSize.xs} className="text-brand" aria-hidden />
          See every tier and your next target
        </span>
        <ChevronRight size={iconSize.xs} className="text-foreground-secondary" aria-hidden />
      </Link>
    </Card>
  );
}
