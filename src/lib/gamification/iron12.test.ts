import { describe, expect, it } from "vitest";
import { makeCardio, makeLedger, makeSession } from "@/test/fixtures";
import { addDaysIso } from "@/lib/dates";
import type { Iron12Run } from "@/types/ledger";
import { computeProgression } from "./progression";
import { IRON12_XP, canJoinIron12, iron12Progress, iron12StartFor, iron12XpEvents, latestIron12 } from "./iron12";

const START = "2026-12-28"; // a Monday
const run: Iron12Run = { startedOn: START, leftOn: null };

/** Workouts on Mon/Wed/Fri of the given week numbers (1-based). */
function trainWeeks(weeks: number[], daysPerWeek = 3) {
  return weeks.flatMap((week) =>
    [0, 2, 4, 5, 6].slice(0, daysPerWeek).map((offset) => makeSession(addDaysIso(START, 7 * (week - 1) + offset), { missionId: `w${week}-${offset}` })),
  );
}

const ledgerWith = (sessions = trainWeeks([]), runs: Iron12Run[] = [run], days = 3) =>
  makeLedger({ sessions, profile: { ...makeLedger().profile, trainingDaysPerWeek: days, iron12Runs: runs } });

describe("iron12StartFor", () => {
  it("starts this week from Monday to Wednesday, else next Monday", () => {
    expect(iron12StartFor("2026-12-28")).toBe("2026-12-28");
    expect(iron12StartFor("2026-12-30")).toBe("2026-12-28");
    expect(iron12StartFor("2026-12-31")).toBe("2027-01-04");
    expect(iron12StartFor("2027-01-03")).toBe("2027-01-04");
  });
});

describe("iron12Progress", () => {
  it("is upcoming before week 1 starts", () => {
    const progress = iron12Progress(run, ledgerWith(), "2026-12-24");
    expect(progress).toMatchObject({ status: "upcoming", banked: 0, currentWeek: null });
    expect(canJoinIron12(progress)).toBe(false);
  });

  it("banks a week on the day the weekly goal is hit; rest days don't count against it", () => {
    const progress = iron12Progress(run, ledgerWith(trainWeeks([1, 2])), addDaysIso(START, 9));
    expect(progress.weeks[0]).toMatchObject({ state: "done", activeDays: 3, countedOn: "2027-01-01" });
    expect(progress.weeks[1]).toMatchObject({ state: "current", activeDays: 2, countedOn: null });
    expect(progress).toMatchObject({ status: "active", banked: 1, missed: 0, currentWeek: 2 });
  });

  it("counts 20-minute cardio as an active day, like the streak", () => {
    const ledger = makeLedger({
      ...ledgerWith(trainWeeks([1], 2)),
      cardio: [makeCardio(addDaysIso(START, 6), 25, "run")],
    });
    expect(iron12Progress(run, ledger, addDaysIso(START, 7)).weeks[0]!.state).toBe("done");
  });

  it("completes on the day the 10th week is banked, even with two misses", () => {
    const weeks = [1, 2, 4, 5, 6, 7, 9, 10, 11, 12];
    const progress = iron12Progress(run, ledgerWith(trainWeeks(weeks)), addDaysIso(START, 7 * 12));
    expect(progress.status).toBe("completed");
    expect(progress.completedOn).toBe(addDaysIso(START, 7 * 11 + 4));
    expect(iron12XpEvents(ledgerWith(trainWeeks(weeks)), addDaysIso(START, 7 * 12))).toEqual([
      { date: progress.completedOn, amount: IRON12_XP },
    ]);
  });

  it("is out once a third week is missed, and a new run can be joined", () => {
    const progress = iron12Progress(run, ledgerWith(trainWeeks([1])), addDaysIso(START, 7 * 4));
    expect(progress).toMatchObject({ status: "out", missed: 3 });
    expect(canJoinIron12(progress)).toBe(true);
  });

  it("stops counting the day the athlete leaves", () => {
    const left = { startedOn: START, leftOn: addDaysIso(START, 3) };
    const progress = iron12Progress(left, ledgerWith(trainWeeks([1, 2]), [left]), addDaysIso(START, 10));
    expect(progress.status).toBe("left");
    expect(progress.weeks[0]).toMatchObject({ activeDays: 2, state: "current" });
  });

  it("follows the athlete's own goal", () => {
    const progress = iron12Progress(run, ledgerWith(trainWeeks([1], 2), [run], 2), addDaysIso(START, 7));
    expect(progress).toMatchObject({ target: 2, banked: 1 });
  });
});

describe("Iron 12 in progression", () => {
  it("pays its XP as its own source and reads the newest run", () => {
    const ledger = ledgerWith(trainWeeks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    const today = addDaysIso(START, 7 * 10);
    expect(computeProgression(ledger, today).xpBySource.challenges).toBe(IRON12_XP);
    expect(latestIron12(ledger, today)?.status).toBe("completed");
    expect(latestIron12(makeLedger(), today)).toBeNull();
  });
});
