import { weekMondayIso } from "@/lib/dates";
import { detectRecentPRs } from "@/lib/prEngine";
import { collectActiveDates } from "@/lib/streakEngine";
import type { CardioActivity } from "@/types/cardio";
import { muscleGroupLabels, type Exercise, type MuscleGroup } from "@/types/exercise";
import type { CompletedSessionSummary } from "@/types/workoutSession";

/** A month in yyyy-mm form. */
export type MonthKey = `${number}-${number}`;

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
/** From this day of the month, the current month's recap is offered ("so far"). */
export const RECAP_OPENS_ON_DAY = 20;
/** Through this day of the next month, the finished month's recap stays offered. */
export const RECAP_CLOSES_ON_DAY = 7;

export function isMonthKey(value: string): value is MonthKey {
  return MONTH_RE.test(value);
}

export function monthName(month: MonthKey): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1]!;
}

function daysInMonth(month: MonthKey): number {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function previousMonth(month: MonthKey): MonthKey {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return (m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`) as MonthKey;
}

/** The month whose recap Home offers today, or null outside the windows. */
export function recapMonthFor(todayIso: string): MonthKey | null {
  const day = Number(todayIso.slice(8, 10));
  const current = todayIso.slice(0, 7) as MonthKey;
  if (day >= RECAP_OPENS_ON_DAY) return current;
  if (day <= RECAP_CLOSES_ON_DAY) return previousMonth(current);
  return null;
}

export interface RecapRecord {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  /** Estimated one-rep max gained over the previous best, in kg. */
  gainKg: number;
}

export interface MonthRecap {
  month: MonthKey;
  name: string;
  /** First and last day covered (the last is today while the month runs). */
  from: string;
  to: string;
  complete: boolean;
  trainingDays: number;
  sessions: number;
  sets: number;
  volumeKg: number;
  /** Workout time plus cardio, in minutes. */
  minutes: number;
  /** Change against the same days of last month; null when last month was empty. */
  vsLastMonth: { sessions: number; volumeKg: number } | null;
  records: RecapRecord[];
  topMuscle: { label: string; sessions: number } | null;
  bestWeek: { from: string; days: number } | null;
  favouriteLift: { exerciseName: string; sessions: number } | null;
}

interface RecapInput {
  sessions: CompletedSessionSummary[];
  cardio: CardioActivity[];
  catalog: readonly Exercise[];
  todayIso: string;
}

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

function totals(sessions: CompletedSessionSummary[]) {
  return {
    sessions: sessions.length,
    volumeKg: Math.round(sessions.reduce((sum, s) => sum + s.totalVolumeKg, 0)),
  };
}

/**
 * The month in numbers, from the local ledger. A running month is counted
 * up to today and compared with the same days of the month before, so
 * "so far" is never measured against a whole month.
 */
export function buildMonthRecap(month: MonthKey, { sessions, cardio, catalog, todayIso }: RecapInput): MonthRecap {
  const from = `${month}-01`;
  const monthEnd = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const complete = todayIso > monthEnd;
  const to = complete ? monthEnd : todayIso;
  const span = Number(to.slice(8, 10));

  const done = sessions.filter((s) => s.setsCompleted > 0);
  const inMonth = done.filter((s) => inRange(s.date, from, to));
  const cardioInMonth = cardio.filter((c) => inRange(c.date, from, to));
  const activeDays = [...collectActiveDates(inMonth, cardioInMonth)].sort();

  const prev = previousMonth(month);
  const prevFrom = `${prev}-01`;
  const prevTo = `${prev}-${String(Math.min(span, daysInMonth(prev))).padStart(2, "0")}`;
  const before = totals(done.filter((s) => inRange(s.date, prevFrom, prevTo)));
  const now = totals(inMonth);

  // One record per lift: its best this month against its best before the
  // month. Bests only rise, so that is the smallest baseline among its events.
  const recordByLift = new Map<string, RecapRecord & { baseline: number; e1rm: number }>();
  for (const pr of detectRecentPRs(done.filter((s) => s.date <= to), from)) {
    const seen = recordByLift.get(pr.exerciseId);
    const baseline = Math.min(seen?.baseline ?? Infinity, pr.previousBest);
    if (seen && pr.e1rm <= seen.e1rm) {
      seen.baseline = baseline;
      seen.gainKg = Math.round((seen.e1rm - baseline) * 10) / 10;
      continue;
    }
    recordByLift.set(pr.exerciseId, {
      exerciseId: pr.exerciseId,
      exerciseName: pr.exerciseName,
      weightKg: pr.weightKg,
      reps: pr.reps,
      baseline,
      e1rm: pr.e1rm,
      gainKg: Math.round((pr.e1rm - baseline) * 10) / 10,
    });
  }
  const records: RecapRecord[] = [...recordByLift.values()]
    .sort((a, b) => b.gainKg - a.gainKg)
    .slice(0, 3)
    .map(({ exerciseId, exerciseName, weightKg, reps, gainKg }) => ({ exerciseId, exerciseName, weightKg, reps, gainKg }));

  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]));
  const muscleSessions = new Map<MuscleGroup, number>();
  const liftSessions = new Map<string, { exerciseName: string; sessions: number }>();
  for (const session of inMonth) {
    const muscles = new Set<MuscleGroup>();
    const lifts = new Set<string>();
    for (const top of session.topSets) {
      const primary = byId.get(top.exerciseId)?.muscleGroups[0];
      if (primary) muscles.add(primary);
      if (!lifts.has(top.exerciseId)) {
        lifts.add(top.exerciseId);
        const entry = liftSessions.get(top.exerciseId) ?? { exerciseName: top.exerciseName, sessions: 0 };
        entry.sessions += 1;
        liftSessions.set(top.exerciseId, entry);
      }
    }
    for (const muscle of muscles) muscleSessions.set(muscle, (muscleSessions.get(muscle) ?? 0) + 1);
  }
  const [topMuscle] = [...muscleSessions.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const [favourite] = [...liftSessions.values()].sort(
    (a, b) => b.sessions - a.sessions || a.exerciseName.localeCompare(b.exerciseName),
  );

  const weeks = new Map<string, number>();
  for (const day of activeDays) {
    const monday = weekMondayIso(day);
    weeks.set(monday, (weeks.get(monday) ?? 0) + 1);
  }
  const [bestWeek] = [...weeks.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return {
    month,
    name: monthName(month),
    from,
    to,
    complete,
    trainingDays: activeDays.length,
    sessions: now.sessions,
    sets: inMonth.reduce((sum, s) => sum + s.setsCompleted, 0),
    volumeKg: now.volumeKg,
    minutes: Math.round(
      inMonth.reduce((sum, s) => sum + s.durationSec, 0) / 60 +
        cardioInMonth.reduce((sum, c) => sum + c.durationMin, 0),
    ),
    vsLastMonth:
      before.sessions > 0
        ? { sessions: now.sessions - before.sessions, volumeKg: now.volumeKg - before.volumeKg }
        : null,
    records,
    topMuscle: topMuscle ? { label: muscleGroupLabels[topMuscle[0]], sessions: topMuscle[1] } : null,
    bestWeek: bestWeek
      ? { from: bestWeek[0] < from ? from : bestWeek[0], days: bestWeek[1] }
      : null,
    favouriteLift: favourite ?? null,
  };
}

/** "12.4 t" from a tonne up, else "860 kg". */
export function formatVolume(kg: number): string {
  return kg >= 1000 ? `${(kg / 1000).toFixed(kg >= 100_000 ? 0 : 1)} t` : `${Math.round(kg)} kg`;
}

/** "6 h 20 min" / "45 min". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

/** "1–21 Dec" for the covered span. */
export function formatSpan(recap: Pick<MonthRecap, "from" | "to" | "name">): string {
  return `${Number(recap.from.slice(8))}–${Number(recap.to.slice(8))} ${recap.name.slice(0, 3)}`;
}

