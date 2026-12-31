import { describe, expect, it } from "vitest";
import { coachTopic } from "./coachTopic";

describe("coachTopic", () => {
  it("names a tip by the rule that wrote it", () => {
    expect(coachTopic("progress-ex-bench-press")).toBe("Progression");
    expect(coachTopic("week-pacing-short")).toBe("Weekly goal");
    expect(coachTopic("week-complete")).toBe("Weekly goal");
    expect(coachTopic("pr-ex-back-squat-2026-12-01")).toBe("Record");
    expect(coachTopic("weigh-in")).toBe("Body");
  });

  it("falls back to a plain label for a rule it doesn't know", () => {
    expect(coachTopic("something-new")).toBe("Tip");
  });
});
