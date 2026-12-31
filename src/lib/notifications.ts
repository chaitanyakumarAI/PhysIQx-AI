import { addDaysIso, weekMondayIso } from "@/lib/dates";
import { detectRecentPRs } from "@/lib/prEngine";
import { computeStreak, collectActiveDates } from "@/lib/streakEngine";
import { IRON12_NEEDED, IRON12_XP, latestIron12 } from "@/lib/gamification/iron12";
import { QUESTS_FIRST_MONDAY, QUEST_XP, SWEEP_XP, weeklyQuests } from "@/lib/gamification/quests";
import { STAMP_XP, monthlyStamps } from "@/lib/gamification/stamps";
import type { ActiveSessionInfo } from "@/lib/coachEngine";
import type { TodaysWorkout } from "@/lib/workoutPlan";
import type { Ledger } from "@/types/ledger";

/**
 * The notification inbox (the bell on Home), derived — never stored — from
 * what actually happened in the athlete's own data, so it works offline,
 * every device shows the same, and sample-data mode runs the same rules on
 * the sample athlete. Social items come from the friends inbox
 * (features/friends) and are remembered by the store. Rule-based; no model.
 */

export type InboxCategory = "now" | "progress" | "social";

export type InboxKind =
  | "resume"
  | "streak-risk"
  | "workout-open"
  | "pr"
  | "quest"
  | "sweep"
  | "stamp"
  | "week-goal"
  | "iron12-week"
  | "iron12-done"
  | "streak"
  | "cheer"
  | "nudge"
  | "share"
  | "circle";

export interface InboxItem {
  /** Stable for the event, so read and dismissed survive reloads and devices. */
  id: string;
  kind: InboxKind;
  category: InboxCategory;
  title: string;
  body: string;
  href: string;
  /** Local day it happened (yyyy-mm-dd). */
  date: string;
  /** The exact moment, when the data has one. */
  at?: string;
}

/** How far back the inbox looks. */
export const INBOX_DAYS = 30;

/** Settings › Notifications switches (profileStore.notificationPreferences). */
export const NOTIFICATION_SWITCHES = {
  reminders: "mission-reminders",
  streak: "streak-risk",
  progress: "progress-updates",
  friends: "friends",
  circle: "circle-activity",
} as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: Record<string, boolean> = {
  [NOTIFICATION_SWITCHES.reminders]: true,
  [NOTIFICATION_SWITCHES.streak]: true,
  [NOTIFICATION_SWITCHES.progress]: true,
  [NOTIFICATION_SWITCHES.friends]: true,
  [NOTIFICATION_SWITCHES.circle]: false,
};

const STREAK_MILESTONES = new Set([7, 14, 21, 30, 50, 75, 100, 150, 200, 365]);
/** From this hour, an open day gets a reminder. */
const EVENING_HOUR = 17;

export interface InboxInput {
  ledger: Ledger;
  todayIso: string;
  /** Local hour now, 0–23. */
  hour: number;
  todaysWorkout: TodaysWorkout | null;
  activeSession: ActiveSessionInfo | null;
  preferences: Record<string, boolean>;
}

const kg = (value: number) => `${Math.round(value * 10) / 10} kg`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function enabled(preferences: Record<string, boolean>, key: string): boolean {
  return preferences[key] ?? DEFAULT_NOTIFICATION_PREFERENCES[key] ?? true;
}

/** Things to do right now: a workout left open, a streak about to end. */
function nowItems(input: InboxInput, trainedThisWeek: number): InboxItem[] {
  const { ledger, todayIso, hour, todaysWorkout, activeSession, preferences } = input;
  if (activeSession) {
    return [
      {
        id: `resume:${activeSession.missionId}:${todayIso}`,
        kind: "resume",
        category: "now",
        title: `Finish ${activeSession.title}`,
        body: `${activeSession.completedSets} of ${activeSession.totalSets} sets done. They're saved.`,
        href: `/session/${activeSession.missionId}`,
        date: todayIso,
      },
    ];
  }
  if (hour < EVENING_HOUR) return [];

  const calendar = {
    sessions: ledger.sessions,
    cardio: ledger.cardio,
    trainingDaysPerWeek: ledger.profile.trainingDaysPerWeek,
    todayIso,
  };
  const streak = computeStreak(calendar);
  if (streak.trainedToday) return [];
  const startHref = todaysWorkout ? `/session/${todaysWorkout.missionId}` : "/train";

  // At risk only if skipping today really breaks it: ask tomorrow's streak.
  const tomorrow = computeStreak({ ...calendar, todayIso: addDaysIso(todayIso, 1) });
  if (enabled(preferences, NOTIFICATION_SWITCHES.streak) && streak.currentStreakDays > 0 && tomorrow.currentStreakDays === 0) {
    return [
      {
        id: `streak-risk:${todayIso}`,
        kind: "streak-risk",
        category: "now",
        title: `Your ${streak.currentStreakDays}-day streak ends tonight`,
        body: "A workout, or 20 minutes of cardio, keeps it going.",
        href: startHref,
        date: todayIso,
      },
    ];
  }
  const goalMet = trainedThisWeek >= ledger.profile.trainingDaysPerWeek;
  if (enabled(preferences, NOTIFICATION_SWITCHES.reminders) && todaysWorkout && todaysWorkout.status !== "done" && !goalMet) {
    return [
      {
        id: `workout-open:${todayIso}`,
        kind: "workout-open",
        category: "now",
        title: `${todaysWorkout.day.name} is still open today`,
        body: "There's still time for today's workout from your plan.",
        href: startHref,
        date: todayIso,
      },
    ];
  }
  return [];
}

/** Records, quests, stamps, weekly goals and Iron 12 weeks in the window. */
function progressItems({ ledger, todayIso }: InboxInput, since: string): InboxItem[] {
  const items: InboxItem[] = [];
  const completedAt = (date: string, exerciseId?: string) =>
    ledger.sessions.find(
      (session) => session.date === date && (!exerciseId || session.topSets.some((set) => set.exerciseId === exerciseId)),
    )?.completedAt;

  for (const pr of detectRecentPRs(ledger.sessions, since)) {
    items.push({
      id: `pr:${pr.exerciseId}:${pr.date}`,
      kind: "pr",
      category: "progress",
      title: `New best: ${pr.exerciseName}`,
      body: `${kg(pr.weightKg)} × ${pr.reps}. Estimated 1RM ${kg(pr.e1rm)}, up from ${kg(pr.previousBest)}.`,
      href: `/train/exercises/${pr.exerciseId}`,
      date: pr.date,
      at: completedAt(pr.date, pr.exerciseId),
    });
  }

  for (let monday = weekMondayIso(since); monday <= todayIso; monday = addDaysIso(monday, 7)) {
    if (monday < QUESTS_FIRST_MONDAY) continue;
    const week = weeklyQuests(ledger, monday, todayIso);
    // Quests finished on the same day are one item, not a list of them.
    const doneByDay = new Map<string, string[]>();
    for (const quest of week.quests) {
      if (!quest.doneOn || quest.doneOn < since) continue;
      doneByDay.set(quest.doneOn, [...(doneByDay.get(quest.doneOn) ?? []), quest.title]);
    }
    for (const [date, titles] of doneByDay) {
      items.push({
        id: `quests:${monday}:${date}`,
        kind: "quest",
        category: "progress",
        title: titles.length === 1 ? `Quest done: ${titles[0]}` : `${titles.length} quests done`,
        body:
          titles.length === 1
            ? `+${QUEST_XP} XP toward this week's sweep.`
            : `${titles.map((title, index) => (index === 0 ? title : title[0]!.toLowerCase() + title.slice(1))).join(" and ")}. +${titles.length * QUEST_XP} XP.`,
        href: "/home",
        date,
      });
    }
    if (week.sweptOn && week.sweptOn >= since) {
      items.push({
        id: `sweep:${monday}`,
        kind: "sweep",
        category: "progress",
        title: "Clean sweep",
        body: `All three of the week's quests. +${SWEEP_XP} XP.`,
        href: "/home",
        date: week.sweptOn,
      });
    }
  }

  for (const stamp of monthlyStamps(ledger, todayIso)) {
    if (!stamp.earnedOn || stamp.earnedOn < since) continue;
    items.push({
      id: `stamp:${stamp.month}`,
      kind: "stamp",
      category: "progress",
      title: `${stamp.label.split(" ")[0]} stamp earned`,
      body: `${stamp.theme.name} is in your collection. +${STAMP_XP} XP.`,
      href: "/profile/achievements",
      date: stamp.earnedOn,
    });
  }

  const iron12 = latestIron12(ledger, todayIso);
  const iron12Days = new Set(iron12?.weeks.flatMap((week) => (week.countedOn ? [week.countedOn] : [])) ?? []);

  // The weekly goal, the day it was reached (an Iron 12 week says it already).
  const target = ledger.profile.trainingDaysPerWeek;
  const active = [...collectActiveDates(ledger.sessions, ledger.cardio)].sort();
  for (let monday = weekMondayIso(since); monday <= todayIso; monday = addDaysIso(monday, 7)) {
    const days = active.filter((date) => date >= monday && date <= addDaysIso(monday, 6));
    const reachedOn = days[target - 1];
    if (!reachedOn || reachedOn < since || iron12Days.has(reachedOn)) continue;
    items.push({
      id: `week-goal:${monday}`,
      kind: "week-goal",
      category: "progress",
      title: "Weekly goal hit",
      body: `${plural(target, "training day")} this week. Rest days are earned now.`,
      href: "/insights",
      date: reachedOn,
    });
  }

  if (iron12) {
    let banked = 0;
    for (const week of iron12.weeks) {
      if (!week.countedOn) continue;
      banked += 1;
      if (week.countedOn < since || banked === IRON12_NEEDED) continue;
      items.push({
        id: `iron12-week:${iron12.run.startedOn}:${week.index}`,
        kind: "iron12-week",
        category: "progress",
        title: `Iron 12: week ${week.index} banked`,
        body: `${banked} of ${IRON12_NEEDED} weeks in.`,
        href: "/home",
        date: week.countedOn,
      });
    }
    if (iron12.completedOn && iron12.completedOn >= since) {
      items.push({
        id: `iron12-done:${iron12.run.startedOn}`,
        kind: "iron12-done",
        category: "progress",
        title: "Iron 12 complete",
        body: `${IRON12_NEEDED} weeks banked. +${IRON12_XP} XP.`,
        href: "/home",
        date: iron12.completedOn,
      });
    }
  }

  const streak = computeStreak({
    sessions: ledger.sessions,
    cardio: ledger.cardio,
    trainingDaysPerWeek: target,
    todayIso,
  });
  if (STREAK_MILESTONES.has(streak.currentStreakDays)) {
    const lastActive = active.at(-1) ?? todayIso;
    items.push({
      id: `streak:${streak.currentStreakDays}:${lastActive}`,
      kind: "streak",
      category: "progress",
      title: `${streak.currentStreakDays}-day streak`,
      body: "Planned rest days included. That's consistency done right.",
      href: "/insights",
      date: lastActive,
    });
  }
  return items;
}

/** Everything from the athlete's own data, newest first; "now" items lead. */
export function deriveInbox(input: InboxInput): InboxItem[] {
  const since = addDaysIso(input.todayIso, -(INBOX_DAYS - 1));
  const monday = weekMondayIso(input.todayIso);
  const trainedThisWeek = [...collectActiveDates(input.ledger.sessions, input.ledger.cardio)].filter(
    (date) => date >= monday && date <= input.todayIso,
  ).length;
  const progress = enabled(input.preferences, NOTIFICATION_SWITCHES.progress) ? progressItems(input, since) : [];
  return [...nowItems(input, trainedThisWeek), ...sortInbox(progress)];
}

const KIND_ORDER: InboxKind[] = [
  "iron12-done",
  "stamp",
  "sweep",
  "week-goal",
  "pr",
  "iron12-week",
  "streak",
  "quest",
  "share",
  "nudge",
  "cheer",
  "circle",
];

/** Newest day first; within a day, the exact time when known, then by weight. */
export function sortInbox(items: InboxItem[]): InboxItem[] {
  return [...items].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.at ?? "").localeCompare(a.at ?? "") ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
  );
}

export interface InboxGroup {
  label: string;
  items: InboxItem[];
}

/** "Now" first, then Today, Yesterday, This week and Earlier. */
export function groupInbox(items: InboxItem[], todayIso: string): InboxGroup[] {
  const yesterday = addDaysIso(todayIso, -1);
  const monday = weekMondayIso(todayIso);
  const buckets: [string, (item: InboxItem) => boolean][] = [
    ["Now", (item) => item.category === "now"],
    ["Today", (item) => item.date === todayIso],
    ["Yesterday", (item) => item.date === yesterday],
    ["This week", (item) => item.date >= monday],
    ["Earlier", () => true],
  ];
  const groups: InboxGroup[] = buckets.map(([label]) => ({ label, items: [] }));
  for (const item of items) {
    const index = buckets.findIndex(([, matches]) => matches(item));
    groups[index]!.items.push(item);
  }
  return groups.filter((group) => group.items.length > 0);
}
