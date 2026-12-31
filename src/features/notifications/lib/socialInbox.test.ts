import { describe, expect, it } from "vitest";
import type { FeedPost, FriendsInbox } from "@/features/friends/types";
import { socialInboxItems } from "./socialInbox";

const inbox: FriendsInbox = {
  cheers: [{ key: "pr:1", fromId: "u2", name: "Alex", avatarPreset: null, createdAt: "2026-12-10T09:00:00.000Z" }],
  nudges: [{ id: 7, fromId: "u3", name: "Sam", avatarPreset: null, createdAt: "2026-12-11T09:00:00.000Z" }],
  shares: [],
};

const post = (isMe: boolean): FeedPost => ({
  key: isMe ? "me:pr" : "them:pr",
  userId: isMe ? "u1" : "u2",
  isMe,
  name: isMe ? "You" : "Alex",
  avatarPreset: null,
  happenedAt: "2026-12-12T09:00:00.000Z",
  cheers: 0,
  cheeredByMe: false,
  cheerNames: [],
  kind: "pr",
  lifts: ["Bench Press"],
});

describe("socialInboxItems", () => {
  it("turns cheers and nudges into items; circle posts stay off by default", () => {
    const items = socialInboxItems(inbox, [post(false)], {});
    expect(items.map((entry) => entry.kind)).toEqual(["cheer", "nudge"]);
    expect(items[0]).toMatchObject({ id: "cheer:pr:1:u2", title: "Alex cheered you on", date: "2026-12-10" });
  });

  it("shows friends' own milestones when switched on, never your own", () => {
    const items = socialInboxItems({ cheers: [], nudges: [], shares: [] }, [post(true), post(false)], {
      "circle-activity": true,
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "circle", title: "Alex", body: "Set a new PR on Bench Press." });
  });

  it("respects the Friends switch", () => {
    expect(socialInboxItems(inbox, [], { friends: false })).toEqual([]);
  });
});
