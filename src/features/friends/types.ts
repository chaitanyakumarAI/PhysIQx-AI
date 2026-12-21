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

export interface FriendsInbox {
  nudges: InboxNudge[];
  shares: InboxShare[];
}

export type AcceptStatus = "added" | "already" | "self" | "not_found" | "full" | "closed";
export type NudgeResult = "sent" | "not_friends" | "too_soon" | "trained_today" | "week_done" | "limit";
