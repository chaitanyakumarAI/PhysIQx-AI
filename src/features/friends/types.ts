/** One person on the circle board: you or a friend (from get_circle). */
export interface CircleMember {
  id: string;
  name: string;
  avatarPreset: string | null;
  isMe: boolean;
  /** Training days a week from onboarding, 1–7. */
  weeklyTarget: number;
  /**
   * False when they keep training days private (Profile › Privacy): the
   * three fields below are then unknown (0 / false / null), not real.
   */
  sharesDays: boolean;
  /** Days trained since Monday, in their own time zone. */
  daysThisWeek: number;
  trainedToday: boolean;
  /** yyyy-mm-dd, or null when not in the last 90 days. */
  lastTrainedOn: string | null;
  /** When you last nudged them, if within the 20-hour window. */
  nudgedByMeAt: string | null;
  friendsSince: string | null;
}

export interface RankedMember extends CircleMember {
  /** Null for people keeping their days private (they sit at the end). */
  rank: number | null;
  /** daysThisWeek ÷ weeklyTarget, capped at 1. */
  adherence: number;
}

export interface InboxNudge {
  id: number;
  fromId: string;
  name: string;
  avatarPreset: string | null;
  createdAt: string;
}

export interface InboxShare {
  id: string;
  fromId: string;
  name: string;
  avatarPreset: string | null;
  createdAt: string;
  /** Unvalidated: checked with userPlanSchema before it's shown or saved. */
  plan: unknown;
}

/** Someone cheered one of your milestones. */
export interface InboxCheer {
  key: string;
  fromId: string;
  name: string;
  avatarPreset: string | null;
  createdAt: string;
}

export interface FriendsInbox {
  nudges: InboxNudge[];
  shares: InboxShare[];
  cheers: InboxCheer[];
}

/** A milestone that posted itself (worked out on the server, migration 013). */
export type FeedPost = {
  key: string;
  userId: string;
  isMe: boolean;
  name: string;
  avatarPreset: string | null;
  happenedAt: string;
  cheers: number;
  cheeredByMe: boolean;
  /** Up to 3 names, only on your own posts. */
  cheerNames: string[];
} & (
  | { kind: "pr"; lifts: string[] }
  | { kind: "workouts"; count: number }
  | { kind: "week"; target: number }
  /** Iron 12: joined, a week banked (week = its number), or finished. */
  | { kind: "iron12"; event: "start" | "week" | "finish"; week: number }
);

export type AcceptStatus = "added" | "already" | "self" | "not_found" | "full" | "closed";
export type NudgeResult = "sent" | "not_friends" | "too_soon" | "trained_today" | "week_done" | "limit";
