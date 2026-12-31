import { describe, expect, it } from "vitest";
import { baseProfile, makeLedger, makeSession, top } from "@/test/fixtures";
import type { Ledger } from "@/types/ledger";
import type { UserPlan } from "@/types/plan";
import { addDaysIso } from "./dates";
import { deriveInbox, groupInbox, sortInbox, type InboxInput, type InboxItem } from "./notifications";
import { resolveTodaysWorkout } from "./workoutPlan";

const MONDAY = "2026-12-07";
const FRIDAY = addDaysIso(MONDAY, 4);

const plan: UserPlan = {
  id: "p1",
  name: "Upper/Lower",
  days: [
    { id: "upper", name: "Upper", exercises: [{ exerciseId: "ex-bench-press", sets: [{ targetReps: 8 }], restSeconds: 120 }] },
    { id: "lower", name: "Lower", exercises: [{ exerciseId: "ex-back-squat", sets: [{ targetReps: 8 }], restSeconds: 150 }] },
  ],
};

function inbox(ledger: Ledger, todayIso: string, overrides: Partial<InboxInput> = {}): InboxItem[] {
  return deriveInbox({
    ledger,
    todayIso,
    hour: 12,
    todaysWorkout: null,
    activeSession: null,
    preferences: {},
    ...overrides,
  });
}

const kinds = (items: InboxItem[]) => items.map((item) => item.kind);

describe("deriveInbox", () => {
  it("starts empty for a new athlete", () => {
    expect(inbox(makeLedger(), MONDAY)).toEqual([]);
  });

  it("lists a new personal record, not the first time a lift is logged", () => {
    const sessions = [
      makeSession(MONDAY, { topSets: [top("ex-bench-press", 60, 8, "Bench Press")] }),
      makeSession(addDaysIso(MONDAY, 2), { topSets: [top("ex-bench-press", 65, 8, "Bench Press")] }),
    ];
    const prs = inbox(makeLedger({ sessions }), FRIDAY).filter((item) => item.kind === "pr");
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({
      id: `pr:ex-bench-press:${addDaysIso(MONDAY, 2)}`,
      title: "New best: Bench Press",
      at: `${addDaysIso(MONDAY, 2)}T10:00:00.000Z`,
    });
  });

  it("marks the day the weekly goal was reached", () => {
    const profile = { ...baseProfile, trainingDaysPerWeek: 3 };
    const sessions = [0, 2, 4].map((offset) => makeSession(addDaysIso(MONDAY, offset)));
    const goal = inbox(makeLedger({ sessions, profile }), addDaysIso(MONDAY, 5)).find((item) => item.kind === "week-goal");
    expect(goal).toMatchObject({ id: `week-goal:${MONDAY}`, date: FRIDAY });
  });

  it("lets the Records and rewards switch turn progress off", () => {
    const sessions = [0, 2, 4].map((offset) => makeSession(addDaysIso(MONDAY, offset)));
    const items = inbox(makeLedger({ sessions }), FRIDAY, { preferences: { "progress-updates": false } });
    expect(items.filter((item) => item.category === "progress")).toEqual([]);
  });

  it("leads with a workout left open, and nothing else that's urgent", () => {
    const items = inbox(makeLedger(), MONDAY, {
      hour: 20,
      activeSession: { missionId: "plan-p1-upper", title: "Upper", completedSets: 3, totalSets: 12 },
    });
    expect(items[0]).toMatchObject({ kind: "resume", title: "Finish Upper", href: "/session/plan-p1-upper" });
    expect(items.filter((item) => item.category === "now")).toHaveLength(1);
  });

  it("warns about a streak only in the evening, and only when skipping today ends it", () => {
    const profile = { ...baseProfile, trainingDaysPerWeek: 7 };
    const today = addDaysIso(MONDAY, 3);
    const sessions = [0, 1, 2].map((offset) => makeSession(addDaysIso(MONDAY, offset)));
    const ledger = makeLedger({ sessions, profile });
    expect(kinds(inbox(ledger, today, { hour: 19 }))).toContain("streak-risk");
    expect(kinds(inbox(ledger, today, { hour: 11 }))).not.toContain("streak-risk");
    expect(kinds(inbox(ledger, today, { hour: 19, preferences: { "streak-risk": false } }))).not.toContain("streak-risk");

    const trained = makeLedger({ sessions: [...sessions, makeSession(today)], profile });
    expect(kinds(inbox(trained, today, { hour: 19 }))).not.toContain("streak-risk");
  });

  it("reminds about today's planned workout in the evening while the week's goal is open", () => {
    const ledger = makeLedger();
    const todaysWorkout = resolveTodaysWorkout(plan, ledger.sessions, MONDAY);
    expect(inbox(ledger, MONDAY, { hour: 18, todaysWorkout })[0]).toMatchObject({
      kind: "workout-open",
      title: "Upper is still open today",
    });
    expect(inbox(ledger, MONDAY, { hour: 18, todaysWorkout, preferences: { "mission-reminders": false } })).toEqual([]);
    expect(inbox(ledger, MONDAY, { hour: 9, todaysWorkout })).toEqual([]);
  });

  it("forgets events older than 30 days", () => {
    const sessions = [
      makeSession(MONDAY, { topSets: [top("ex-bench-press", 60, 8)] }),
      makeSession(addDaysIso(MONDAY, 1), { topSets: [top("ex-bench-press", 70, 8)] }),
    ];
    expect(kinds(inbox(makeLedger({ sessions }), addDaysIso(MONDAY, 10)))).toContain("pr");
    expect(kinds(inbox(makeLedger({ sessions }), addDaysIso(MONDAY, 40)))).not.toContain("pr");
  });
});

describe("sortInbox and groupInbox", () => {
  const item = (id: string, date: string, overrides: Partial<InboxItem> = {}): InboxItem => ({
    id,
    kind: "quest",
    category: "progress",
    title: id,
    body: "",
    href: "/home",
    date,
    ...overrides,
  });

  it("puts the newest first and groups by day", () => {
    const today = FRIDAY;
    const items = sortInbox([
      item("old", addDaysIso(today, -10)),
      item("today", today),
      item("week", MONDAY),
      item("yesterday", addDaysIso(today, -1)),
    ]);
    expect(items.map((entry) => entry.id)).toEqual(["today", "yesterday", "week", "old"]);
    const groups = groupInbox([item("now", today, { category: "now", kind: "resume" }), ...items], today);
    expect(groups.map((group) => group.label)).toEqual(["Now", "Today", "Yesterday", "This week", "Earlier"]);
  });
});
