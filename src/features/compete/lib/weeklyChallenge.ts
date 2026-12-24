import { addDaysIso, daysBetweenIso, weekMondayIso } from "@/lib/dates";
import { computePercent } from "@/lib/math";
import type { CompletedSessionSummary } from "@/types/workoutSession";

/**
 * The weekly challenge as a personal target: what the athlete lifted this
 * week (Monday to Sunday, local days) against the goal, from their own log.
 * No crowd, no rank: those only exist in sample-data mode until there is a
 * real challenge backend.
 */
export interface WeeklyChallengeProgress {
  progress: number;
  percent: number;
  /** Days left including today: 7 on Monday, 1 on Sunday. */
  daysLeft: number;
  weekStart: string;
  weekEnd: string;
}

export function weeklyVolumeProgress(
  sessions: readonly CompletedSessionSummary[],
  todayIso: string,
  target: number,
): WeeklyChallengeProgress {
  const weekStart = weekMondayIso(todayIso);
  const weekEnd = addDaysIso(weekStart, 6);
  const lifted = sessions.reduce(
    (sum, s) =>
      s.status !== "abandoned" && s.date >= weekStart && s.date <= todayIso ? sum + (s.totalVolumeKg || 0) : sum,
    0,
  );
  const progress = Math.round(lifted);
  return {
    progress,
    percent: Math.min(100, computePercent(Math.min(progress, target), target)),
    daysLeft: daysBetweenIso(todayIso, weekEnd) + 1,
    weekStart,
    weekEnd,
  };
}

export function daysLeftLabel(daysLeft: number): string {
  return daysLeft <= 1 ? "Last day" : `${daysLeft}d left`;
}
