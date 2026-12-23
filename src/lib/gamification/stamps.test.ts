import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeLedger } from "@/test/fixtures";
import type { WeekQuests } from "./quests";

const weeks: WeekQuests[] = [];
vi.mock("./quests", () => ({ questHistory: () => weeks }));

const { STAMP_TARGET, STAMP_XP, monthlyStamps, stampXpEvents } = await import("./stamps");

/** A quest week whose quests were done on the given days (null: not done). */
function week(weekStart: string, done: (string | null)[]): WeekQuests {
  return {
    weekStart,
    weekEnd: weekStart,
    sweptOn: null,
    quests: done.map((doneOn, index) => ({
      id: "starter-workout",
      title: `Quest ${index}`,
      target: 1,
      progress: doneOn ? 1 : 0,
      unit: null,
      doneOn,
    })),
  };
}

describe("monthlyStamps", () => {
  beforeEach(() => {
    weeks.length = 0;
  });

  it("has nothing before the first stamp month", () => {
    expect(monthlyStamps(makeLedger(), "2026-11-30")).toEqual([]);
  });

  it("earns the stamp on the day of the month's eighth quest", () => {
    weeks.push(
      week("2026-11-30", ["2026-11-30", "2026-12-01", "2026-12-02"]), // one falls in November
      week("2026-12-07", ["2026-12-07", "2026-12-08", "2026-12-09"]),
      week("2026-12-14", ["2026-12-15", "2026-12-16", "2026-12-18"]),
      week("2026-12-21", ["2026-12-22", null, null]),
    );
    const [december] = monthlyStamps(makeLedger(), "2026-12-23");
    expect(december).toMatchObject({
      month: "2026-12",
      label: "December 2026",
      short: "Dec",
      progress: STAMP_TARGET,
      earnedOn: "2026-12-18",
      status: "earned",
    });
    expect(december!.theme.name).toBe("Winter Iron");
    expect(stampXpEvents(makeLedger(), "2026-12-23")).toEqual([{ date: "2026-12-18", amount: STAMP_XP }]);
  });

  it("keeps the current month in progress and seals a month that ended short", () => {
    weeks.push(week("2026-12-28", ["2026-12-29", "2027-01-02", null]));
    const stamps = monthlyStamps(makeLedger(), "2027-01-03");
    expect(stamps.map((stamp) => [stamp.month, stamp.status, stamp.progress])).toEqual([
      ["2026-12", "sealed", 1],
      ["2027-01", "in-progress", 1],
    ]);
    expect(stamps[1]!.theme.name).toBe("Fresh Start");
    expect(stampXpEvents(makeLedger(), "2027-01-03")).toEqual([]);
  });
});
