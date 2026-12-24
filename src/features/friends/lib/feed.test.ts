import { describe, expect, it } from "vitest";
import { parseFeed } from "../api/friendsApi";
import type { FeedPost } from "../types";
import { cheeredByLabel, postAction, timeAgo } from "./feed";

const base = {
  key: "k",
  userId: "u",
  isMe: false,
  name: "Sam",
  avatarPreset: null,
  happenedAt: "2026-12-22T08:00:00Z",
  cheers: 0,
  cheeredByMe: false,
  cheerNames: [],
};

describe("postAction", () => {
  it("names lifts, never weights", () => {
    expect(postAction({ ...base, kind: "pr", lifts: ["Bench Press"] })).toBe("set a new PR on Bench Press");
    expect(postAction({ ...base, kind: "pr", lifts: ["Bench Press", "Back Squat"] })).toBe(
      "set new PRs on Bench Press and Back Squat",
    );
    expect(postAction({ ...base, kind: "pr", lifts: ["A", "B", "C", "D"] })).toBe("set new PRs on A, B and 2 more");
  });

  it("speaks to you on your own posts", () => {
    expect(postAction({ ...base, kind: "workouts", count: 1 })).toBe("logged their first workout");
    expect(postAction({ ...base, isMe: true, kind: "workouts", count: 1 })).toBe("logged your first workout");
    expect(postAction({ ...base, kind: "workouts", count: 50 })).toBe("reached 50 workouts");
    expect(postAction({ ...base, isMe: true, kind: "week", target: 4 })).toBe("hit your weekly goal: 4 days trained");
  });

  it("words Iron 12 posts", () => {
    expect(postAction({ ...base, kind: "iron12", event: "start", week: 0 })).toBe("started Iron 12");
    expect(postAction({ ...base, kind: "iron12", event: "week", week: 4 })).toBe("banked week 4 of Iron 12");
    expect(postAction({ ...base, kind: "iron12", event: "finish", week: 10 })).toBe("finished Iron 12");
    const row = { key: "k", user_id: "u", is_me: false, name: "Sam", avatar_preset: null, happened_at: base.happenedAt, cheers: 0, cheered_by_me: false, cheer_names: [] };
    expect(parseFeed([{ ...row, kind: "iron12", detail: { event: "week", week: 3, banked: 3 } }])).toMatchObject([{ kind: "iron12", event: "week", week: 3 }]);
    expect(parseFeed([{ ...row, kind: "iron12", detail: { event: "bogus" } }])).toEqual([]);
  });
});

describe("cheeredByLabel", () => {
  const mine = (cheers: number, cheerNames: string[]): FeedPost => ({ ...base, isMe: true, kind: "workouts", count: 10, cheers, cheerNames });
  it("lists who cheered", () => {
    expect(cheeredByLabel(mine(0, []))).toBeNull();
    expect(cheeredByLabel(mine(1, ["Sam"]))).toBe("Cheered by Sam");
    expect(cheeredByLabel(mine(2, ["Sam", "Alex"]))).toBe("Cheered by Sam and Alex");
    expect(cheeredByLabel(mine(5, ["Sam", "Alex", "Jo"]))).toBe("Cheered by Sam, Alex and 3 others");
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  it("is short", () => {
    expect(timeAgo("2026-12-22T11:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-22T11:48:00Z", now)).toBe("12m");
    expect(timeAgo("2026-12-22T09:00:00Z", now)).toBe("3h");
    expect(timeAgo("2026-12-20T09:00:00Z", now)).toBe("2d");
  });
});

describe("parseFeed", () => {
  it("keeps known kinds and skips the rest", () => {
    const row = { key: "k", user_id: "u", is_me: false, name: "Sam", avatar_preset: null, happened_at: "x", cheers: 2, cheered_by_me: true, cheer_names: [] };
    const posts = parseFeed([
      { ...row, kind: "pr", detail: { lifts: ["Bench Press"] } },
      { ...row, kind: "streak", detail: { days: 30 } },
      { ...row, kind: "workouts", detail: { count: "bad" } },
    ]);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ kind: "pr", lifts: ["Bench Press"], cheers: 2, cheeredByMe: true });
  });
});
