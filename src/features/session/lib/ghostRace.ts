import { calculateEpley1RM } from "@/lib/prEngine";
import type { CompletedSessionSummary, TopSet } from "@/types/workoutSession";

/**
 * Ghost race (docs/FRIENDS_RECAP_PLAN.md, item 5): race your own last run
 * of the same workout. The ghost is the newest finished session with the
 * same missionId; the race is on volume, or on sets when the ghost moved no
 * weight (bodyweight days). Pure and local; no other users involved.
 */

export interface Ghost {
  date: string;
  /** "kg" races volume; "sets" races completed sets. */
  metric: "kg" | "sets";
  target: number;
}

export function findGhost(
  history: readonly CompletedSessionSummary[],
  missionId: string,
  excludeSessionId: string | undefined,
): Ghost | null {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const entry = history[index]!;
    if (entry.id === excludeSessionId || entry.missionId !== missionId) continue;
    if (entry.setsCompleted <= 0 || entry.status === "abandoned") continue;
    return entry.totalVolumeKg > 0
      ? { date: entry.date, metric: "kg", target: entry.totalVolumeKg }
      : { date: entry.date, metric: "sets", target: entry.setsCompleted };
  }
  return null;
}

export interface RaceStatus {
  /** 0–1 of the ghost's total, capped at 1. */
  share: number;
  /** Positive once past the ghost. */
  lead: number;
  beaten: boolean;
}

export function raceStatus(ghost: Ghost, current: number): RaceStatus {
  const value = Math.max(0, Math.round(current));
  return {
    share: ghost.target > 0 ? Math.min(1, value / ghost.target) : 1,
    lead: value - ghost.target,
    beaten: value > ghost.target,
  };
}

const formatAmount = (ghost: Ghost, amount: number) =>
  ghost.metric === "kg"
    ? `${Math.abs(amount).toLocaleString("en-US")} kg`
    : `${Math.abs(amount)} ${Math.abs(amount) === 1 ? "set" : "sets"}`;

/** The line on the workout-complete screen. Never shames: short still counts. */
export function raceResultLine(ghost: Ghost, current: number): string {
  const { lead } = raceStatus(ghost, current);
  if (lead > 0) return `You beat last time by ${formatAmount(ghost, lead)}.`;
  if (lead === 0) return "Dead level with last time.";
  return `${formatAmount(ghost, lead)} short of last time. Still counts.`;
}

/** A completed set beats last time's top set on estimated 1RM (reps for bodyweight). */
export function beatsTopSet(
  top: Pick<TopSet, "weightKg" | "reps">,
  set: { weight: number | null; reps: number | null; completed: boolean },
): boolean {
  if (!set.completed || !set.reps || set.reps <= 0) return false;
  const weight = Math.max(0, set.weight ?? 0);
  if (top.weightKg <= 0) return weight === 0 && set.reps > top.reps;
  return calculateEpley1RM(weight, set.reps) > calculateEpley1RM(top.weightKg, top.reps);
}
