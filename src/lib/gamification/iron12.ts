import { addDaysIso, daysBetweenIso, weekMondayIso, weekdayIndex } from "@/lib/dates";
import { collectActiveDates } from "@/lib/streakEngine";
import type { Iron12Run, Ledger } from "@/types/ledger";

/**
 * Iron 12 (docs/FRIENDS_RECAP_PLAN.md, item 5; owner named it 2026-12-22):
 * an opt-in 12-week consistency challenge. A week counts when the athlete
 * hits their own weekly training goal (active days: the streak's rule), so
 * rest days are part of the plan and there's no daily pressure. Finish by
 * banking 10 of the 12 weeks. Derived from the ledger; only the start date
 * is stored. Rule-based; no model.
 */

export const IRON12_WEEKS = 12;
export const IRON12_NEEDED = 10;
export const IRON12_XP = 500;
/** The finisher's badge art under public/, or null until it lands (an icon shows). */
export const IRON12_ART: string | null = "/challenges/iron12.webp";
/** Kept in sync storage; a longer history isn't needed. */
export const IRON12_MAX_RUNS = 20;

export type Iron12WeekState = "done" | "missed" | "current" | "upcoming";

export interface Iron12Week {
  /** 1–12 */
  index: number;
  start: string;
  end: string;
  activeDays: number;
  /** The day the goal was hit, if it was. */
  countedOn: string | null;
  state: Iron12WeekState;
}

export type Iron12Status =
  /** Joined; week 1 starts on a later Monday. */
  | "upcoming"
  | "active"
  /** 10 weeks banked (it can happen before week 12 ends). */
  | "completed"
  /** Too many weeks missed to reach 10. */
  | "out"
  /** All 12 weeks over, fewer than 10 banked. */
  | "ended"
  | "left";

export interface Iron12Progress {
  run: Iron12Run;
  status: Iron12Status;
  weeks: Iron12Week[];
  /** Training days a week this run asks for (the athlete's own goal). */
  target: number;
  banked: number;
  missed: number;
  /** The week today falls in (1–12), or null outside the run. */
  currentWeek: number | null;
  /** The day the 10th week was banked. */
  completedOn: string | null;
}

export const iron12Target = (trainingDaysPerWeek: number) =>
  Math.max(1, Math.min(7, Math.round(trainingDaysPerWeek || 3)));

/**
 * When a run joined today starts: this week if it's Monday–Wednesday (there's
 * time to hit the goal), otherwise next Monday.
 */
export function iron12StartFor(todayIso: string): string {
  const monday = weekMondayIso(todayIso);
  return weekdayIndex(todayIso) <= 2 ? monday : addDaysIso(monday, 7);
}

export function iron12Progress(run: Iron12Run, ledger: Ledger, todayIso: string): Iron12Progress {
  const target = iron12Target(ledger.profile.trainingDaysPerWeek);
  const active = [...collectActiveDates(ledger.sessions, ledger.cardio)].sort();
  // A run someone left stops counting the day they left.
  const lastDay = run.leftOn && run.leftOn < todayIso ? run.leftOn : todayIso;

  const weeks: Iron12Week[] = [];
  for (let index = 1; index <= IRON12_WEEKS; index += 1) {
    const start = addDaysIso(run.startedOn, 7 * (index - 1));
    const end = addDaysIso(start, 6);
    const days = active.filter((date) => date >= start && date <= end && date <= lastDay);
    const countedOn = days.length >= target ? days[target - 1]! : null;
    const state: Iron12WeekState = countedOn
      ? "done"
      : end < lastDay
        ? "missed"
        : start <= lastDay
          ? "current"
          : "upcoming";
    weeks.push({ index, start, end, activeDays: days.length, countedOn, state });
  }

  const banked = weeks.filter((week) => week.countedOn).length;
  const missed = weeks.filter((week) => week.state === "missed").length;
  const tenth = weeks.filter((week) => week.countedOn).map((week) => week.countedOn!).sort()[IRON12_NEEDED - 1];
  const completedOn = tenth ?? null;
  const runEnd = addDaysIso(run.startedOn, 7 * IRON12_WEEKS - 1);
  const inRun = todayIso >= run.startedOn && todayIso <= runEnd;

  let status: Iron12Status;
  if (completedOn) status = "completed";
  else if (run.leftOn) status = "left";
  else if (todayIso < run.startedOn) status = "upcoming";
  else if (todayIso > runEnd) status = "ended";
  else if (IRON12_WEEKS - missed < IRON12_NEEDED) status = "out";
  else status = "active";

  return {
    run,
    status,
    weeks,
    target,
    banked,
    missed,
    currentWeek: inRun ? Math.floor(daysBetweenIso(run.startedOn, todayIso) / 7) + 1 : null,
    completedOn,
  };
}

/** The athlete's newest run, if any. */
export function latestIron12(ledger: Ledger, todayIso: string): Iron12Progress | null {
  const run = ledger.profile.iron12Runs?.at(-1);
  return run ? iron12Progress(run, ledger, todayIso) : null;
}

/** Every finished run, oldest first (for XP and the collection). */
export function finishedIron12(ledger: Ledger, todayIso: string): Iron12Progress[] {
  return (ledger.profile.iron12Runs ?? [])
    .map((run) => iron12Progress(run, ledger, todayIso))
    .filter((progress) => progress.completedOn !== null);
}

export function iron12XpEvents(ledger: Ledger, todayIso: string): { date: string; amount: number }[] {
  return finishedIron12(ledger, todayIso).map((progress) => ({ date: progress.completedOn!, amount: IRON12_XP }));
}

/** Whether a new run can be joined now (nothing upcoming or running). */
export function canJoinIron12(progress: Iron12Progress | null): boolean {
  return !progress || !["upcoming", "active"].includes(progress.status);
}
