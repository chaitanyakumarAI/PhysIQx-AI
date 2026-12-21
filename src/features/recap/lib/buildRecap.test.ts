import { describe, expect, it } from "vitest";
import { mockExercises } from "@/data/exercises";
import type { CompletedSessionSummary } from "@/types/workoutSession";
import { buildMonthRecap, formatMinutes, formatVolume, recapMonthFor } from "./buildRecap";

const bench = mockExercises.find((e) => e.muscleGroups[0] === "chest")!;
const squat = mockExercises.find((e) => e.muscleGroups[0] === "legs")!;

function session(date: string, weightKg: number, extra: Partial<CompletedSessionSummary> = {}): CompletedSessionSummary {
  return {
    id: `s-${date}-${weightKg}`,
    missionId: "m",
    title: "Push",
    date,
    completedAt: `${date}T10:00:00.000Z`,
    durationSec: 3600,
    setsCompleted: 12,
    totalVolumeKg: 4000,
    xpEarned: 50,
    topSets: [{ exerciseId: bench.id, exerciseName: bench.name, weightKg, reps: 5 }],
    ...extra,
  };
}

describe("recapMonthFor", () => {
  it("offers the running month from the 20th, last month through the 7th", () => {
    expect(recapMonthFor("2026-12-21")).toBe("2026-12");
    expect(recapMonthFor("2027-01-05")).toBe("2026-12");
    expect(recapMonthFor("2026-12-12")).toBeNull();
  });
});

describe("buildMonthRecap", () => {
  const history = [
    session("2026-11-03", 60),
    session("2026-12-01", 62),
    session("2026-12-02", 65, {
      topSets: [
        { exerciseId: bench.id, exerciseName: bench.name, weightKg: 65, reps: 5 },
        { exerciseId: squat.id, exerciseName: squat.name, weightKg: 100, reps: 5 },
      ],
    }),
    session("2026-12-09", 70),
    session("2026-12-25", 75), // after "today": not counted yet
    session("2026-12-10", 0, { setsCompleted: 0, totalVolumeKg: 0, topSets: [] }), // abandoned
  ];
  const recap = buildMonthRecap("2026-12", { sessions: history, cardio: [], catalog: mockExercises, todayIso: "2026-12-21" });

  it("counts only finished sessions up to today", () => {
    expect(recap.complete).toBe(false);
    expect(recap.to).toBe("2026-12-21");
    expect(recap.sessions).toBe(3);
    expect(recap.trainingDays).toBe(3);
    expect(recap.sets).toBe(36);
    expect(recap.volumeKg).toBe(12000);
    expect(recap.minutes).toBe(180);
  });

  it("compares with the same days of last month", () => {
    expect(recap.vsLastMonth).toEqual({ sessions: 2, volumeKg: 8000 });
  });

  it("finds records, the top muscle, the favourite lift and the best week", () => {
    // One record per lift, measured from the best before December (60 kg × 5, about 70 kg e1RM).
    expect(recap.records).toHaveLength(1);
    expect(recap.records[0]).toMatchObject({ exerciseId: bench.id, weightKg: 70, reps: 5, gainKg: 11.7 });
    expect(recap.topMuscle).toEqual({ label: "Chest", sessions: 3 });
    expect(recap.favouriteLift).toEqual({ exerciseName: bench.name, sessions: 3 });
    expect(recap.bestWeek).toEqual({ from: "2026-12-01", days: 2 });
  });

  it("counts a whole month once it has ended", () => {
    const full = buildMonthRecap("2026-12", { sessions: history, cardio: [], catalog: mockExercises, todayIso: "2027-01-02" });
    expect(full.complete).toBe(true);
    expect(full.sessions).toBe(4);
  });

  it("formats volume and time", () => {
    expect(formatVolume(860)).toBe("860 kg");
    expect(formatVolume(12_400)).toBe("12.4 t");
    expect(formatMinutes(380)).toBe("6 h 20 min");
    expect(formatMinutes(45)).toBe("45 min");
  });
});
