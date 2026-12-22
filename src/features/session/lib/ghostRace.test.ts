import { describe, expect, it } from "vitest";
import type { CompletedSessionSummary } from "@/types/workoutSession";
import { beatsTopSet, findGhost, raceResultLine, raceStatus } from "./ghostRace";

const entry = (overrides: Partial<CompletedSessionSummary>): CompletedSessionSummary => ({
  id: "s1",
  missionId: "push",
  title: "Push",
  date: "2026-12-01",
  completedAt: "2026-12-01T10:00:00.000Z",
  durationSec: 3600,
  setsCompleted: 12,
  totalVolumeKg: 3000,
  xpEarned: 100,
  topSets: [],
  status: "completed",
  ...overrides,
});

describe("findGhost", () => {
  it("takes the newest finished run of the same workout, skipping the live one", () => {
    const history = [
      entry({ id: "a", date: "2026-11-24", totalVolumeKg: 2800 }),
      entry({ id: "b", missionId: "pull", date: "2026-11-27" }),
      entry({ id: "c", date: "2026-12-01", totalVolumeKg: 3100 }),
      entry({ id: "live", date: "2026-12-08", totalVolumeKg: 500 }),
    ];
    expect(findGhost(history, "push", "live")).toEqual({ date: "2026-12-01", metric: "kg", target: 3100 });
  });

  it("races sets when the ghost moved no weight, and skips abandoned or empty runs", () => {
    const history = [
      entry({ id: "a", totalVolumeKg: 0, setsCompleted: 9 }),
      entry({ id: "b", status: "abandoned" }),
      entry({ id: "c", setsCompleted: 0 }),
    ];
    expect(findGhost(history, "push", undefined)).toEqual({ date: "2026-12-01", metric: "sets", target: 9 });
  });

  it("has no ghost for a first run", () => {
    expect(findGhost([entry({ missionId: "legs" })], "push", undefined)).toBeNull();
  });
});

describe("race", () => {
  const ghost = { date: "2026-12-01", metric: "kg" as const, target: 3000 };

  it("tracks share and lead", () => {
    expect(raceStatus(ghost, 1500)).toEqual({ share: 0.5, lead: -1500, beaten: false });
    expect(raceStatus(ghost, 3240)).toEqual({ share: 1, lead: 240, beaten: true });
  });

  it("words the result without shaming", () => {
    expect(raceResultLine(ghost, 3240)).toBe("You beat last time by 240 kg.");
    expect(raceResultLine(ghost, 3000)).toBe("Dead level with last time.");
    expect(raceResultLine(ghost, 2820)).toBe("180 kg short of last time. Still counts.");
    expect(raceResultLine({ ...ghost, metric: "sets", target: 9 }, 10)).toBe("You beat last time by 1 set.");
  });
});

describe("beatsTopSet", () => {
  const top = { weightKg: 60, reps: 8 };
  it("compares estimated 1RM on completed sets only", () => {
    expect(beatsTopSet(top, { weight: 62.5, reps: 8, completed: true })).toBe(true);
    expect(beatsTopSet(top, { weight: 55, reps: 12, completed: true })).toBe(false);
    expect(beatsTopSet(top, { weight: 70, reps: 5, completed: false })).toBe(false);
    expect(beatsTopSet(top, { weight: 60, reps: 8, completed: true })).toBe(false);
  });
});
