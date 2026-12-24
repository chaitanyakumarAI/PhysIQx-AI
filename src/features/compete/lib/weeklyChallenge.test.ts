import { describe, expect, it } from "vitest";
import type { CompletedSessionSummary } from "@/types/workoutSession";
import { daysLeftLabel, weeklyVolumeProgress } from "./weeklyChallenge";

function session(date: string, kg: number, status?: CompletedSessionSummary["status"]): CompletedSessionSummary {
  return { id: date + kg, missionId: "m", title: "t", date, completedAt: `${date}T10:00:00Z`, durationSec: 1, setsCompleted: 1, totalVolumeKg: kg, xpEarned: 0, topSets: [], status };
}

describe("weeklyVolumeProgress", () => {
  // 2026-12-24 is a Thursday: the week runs Mon 21 to Sun 27.
  const sessions = [
    session("2026-12-20", 9000), // last Sunday: not this week
    session("2026-12-21", 12000.4),
    session("2026-12-23", 8000, "abandoned"),
    session("2026-12-24", 6000),
  ];

  it("counts Monday to today, skips abandoned and other weeks", () => {
    const week = weeklyVolumeProgress(sessions, "2026-12-24", 40_000);
    expect(week).toMatchObject({ progress: 18000, percent: 45, daysLeft: 4, weekStart: "2026-12-21", weekEnd: "2026-12-27" });
  });

  it("caps the percent and counts down to the last day", () => {
    expect(weeklyVolumeProgress([session("2026-12-27", 50_000)], "2026-12-27", 40_000)).toMatchObject({ percent: 100, daysLeft: 1 });
    expect(weeklyVolumeProgress([], "2026-12-21", 40_000).daysLeft).toBe(7);
    expect(daysLeftLabel(1)).toBe("Last day");
    expect(daysLeftLabel(4)).toBe("4d left");
  });
});
