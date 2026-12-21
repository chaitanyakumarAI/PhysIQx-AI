import { describe, expect, it } from "vitest";
import type { CircleMember } from "../types";
import {
  formatInviteCode,
  lastTrainedLabel,
  normalizeInviteCode,
  nudgeStateOf,
  rankCircle,
} from "./circle";

const member = (id: string, daysThisWeek: number, weeklyTarget: number, extra: Partial<CircleMember> = {}): CircleMember => ({
  id,
  name: id,
  avatarPreset: null,
  isMe: false,
  weeklyTarget,
  sharesDays: true,
  daysThisWeek,
  trainedToday: false,
  lastTrainedOn: null,
  nudgedByMeAt: null,
  friendsSince: null,
  ...extra,
});

describe("rankCircle", () => {
  it("ranks by share of the plan done, not by raw days", () => {
    const ranked = rankCircle([member("advanced", 4, 6), member("beginner", 3, 3), member("mid", 2, 4)]);
    expect(ranked.map((m) => m.id)).toEqual(["beginner", "advanced", "mid"]);
    expect(ranked[0]?.adherence).toBe(1);
  });

  it("caps adherence at the target and shares ranks on a tie", () => {
    const ranked = rankCircle([member("a", 5, 3), member("b", 5, 4), member("c", 2, 4), member("d", 2, 4)]);
    expect(ranked.map((m) => [m.id, m.rank])).toEqual([["a", 1], ["b", 1], ["c", 3], ["d", 3]]);
  });
});

describe("private members", () => {
  it("come last and unranked, whatever their numbers say", () => {
    const ranked = rankCircle([member("hidden", 0, 3, { sharesDays: false }), member("a", 1, 4)]);
    expect(ranked.map((m) => [m.id, m.rank])).toEqual([["a", 1], ["hidden", null]]);
  });

  it("can be nudged without revealing whether they trained", () => {
    expect(nudgeStateOf(member("x", 0, 3, { sharesDays: false }))).toBe("available");
    expect(nudgeStateOf(member("x", 0, 3, { sharesDays: false, nudgedByMeAt: "2026-12-21T08:00:00Z" }))).toBe("nudged");
  });
});

describe("nudgeStateOf", () => {
  it("never nudges someone who trained today, met their week, or was just nudged", () => {
    expect(nudgeStateOf(member("x", 1, 4))).toBe("available");
    expect(nudgeStateOf(member("x", 1, 4, { trainedToday: true }))).toBe("trained_today");
    expect(nudgeStateOf(member("x", 4, 4))).toBe("week_done");
    expect(nudgeStateOf(member("x", 1, 4, { nudgedByMeAt: "2026-12-21T08:00:00Z" }))).toBe("nudged");
    expect(nudgeStateOf(member("x", 0, 4, { isMe: true }))).toBe("self");
  });
});

describe("invite codes", () => {
  it("accepts typed codes in any case or format", () => {
    expect(normalizeInviteCode(" abcd-2345 ")).toBe("ABCD2345");
    expect(normalizeInviteCode("ABCD 2345")).toBe("ABCD2345");
  });

  it("rejects codes that can't exist", () => {
    expect(normalizeInviteCode("ABCD234")).toBeNull();
    expect(normalizeInviteCode("ABCD2340")).toBeNull(); // 0 isn't in the alphabet
    expect(normalizeInviteCode("OIOI2345")).toBeNull();
  });

  it("formats for reading aloud", () => {
    expect(formatInviteCode("ABCD2345")).toBe("ABCD-2345");
  });
});

describe("lastTrainedLabel", () => {
  it("speaks in days", () => {
    expect(lastTrainedLabel("2026-12-21", "2026-12-21")).toBe("Today");
    expect(lastTrainedLabel("2026-12-20", "2026-12-21")).toBe("Yesterday");
    expect(lastTrainedLabel("2026-12-17", "2026-12-21")).toBe("4 days ago");
    expect(lastTrainedLabel(null, "2026-12-21")).toBe("Not lately");
  });
});
