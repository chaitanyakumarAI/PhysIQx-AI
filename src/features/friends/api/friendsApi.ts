import { createClient } from "@/lib/supabase/client";
import type { AcceptStatus, CircleMember, FriendsInbox, NudgeResult } from "../types";

/** The friends functions aren't on the server yet (migration 011 not applied). */
export class FriendsUnavailableError extends Error {
  constructor() {
    super("Friends isn't available yet.");
  }
}

interface RpcError {
  code?: string;
  message: string;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = (await createClient().rpc(fn, args)) as { data: T; error: RpcError | null };
  if (error) {
    if (error.code === "PGRST202" || /could not find the function|does not exist/i.test(error.message)) {
      throw new FriendsUnavailableError();
    }
    throw new Error(error.message);
  }
  return data;
}

/** The viewer's IANA zone: week boundaries and "today" follow it. */
export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

interface CircleRow {
  user_id: string;
  name: string;
  avatar_preset: string | null;
  is_me: boolean;
  weekly_target: number;
  /** Absent before migration 012: everyone shared. */
  shares_days?: boolean;
  days_this_week: number | null;
  trained_today: boolean | null;
  last_trained_on: string | null;
  nudged_by_me_at: string | null;
  friends_since: string | null;
}

export async function fetchCircle(): Promise<CircleMember[]> {
  const rows = await rpc<CircleRow[]>("get_circle", { p_tz: viewerTimeZone() });
  return (rows ?? []).map((row) => ({
    id: row.user_id,
    name: row.name,
    avatarPreset: row.avatar_preset,
    isMe: row.is_me,
    weeklyTarget: Number(row.weekly_target) || 3,
    sharesDays: row.shares_days !== false,
    daysThisWeek: Number(row.days_this_week) || 0,
    trainedToday: Boolean(row.trained_today),
    lastTrainedOn: row.last_trained_on,
    nudgedByMeAt: row.nudged_by_me_at,
    friendsSince: row.friends_since,
  }));
}

interface InboxPayload {
  nudges: { id: number; from_id: string; name: string; avatar_preset: string | null; created_at: string }[];
  shares: { id: string; from_id: string; name: string; avatar_preset: string | null; created_at: string; plan: unknown }[];
}

export async function fetchInbox(): Promise<FriendsInbox> {
  const data = await rpc<InboxPayload | null>("get_friends_inbox");
  return {
    nudges: (data?.nudges ?? []).map((n) => ({
      id: n.id,
      fromId: n.from_id,
      name: n.name,
      avatarPreset: n.avatar_preset,
      createdAt: n.created_at,
    })),
    shares: (data?.shares ?? []).map((s) => ({
      id: s.id,
      fromId: s.from_id,
      name: s.name,
      avatarPreset: s.avatar_preset,
      createdAt: s.created_at,
      plan: s.plan,
    })),
  };
}

export const fetchInviteCode = () => rpc<string>("my_invite_code");
export const resetInviteCode = () => rpc<string>("reset_invite_code");

export async function acceptInvite(code: string): Promise<{ status: AcceptStatus; name: string | null }> {
  const rows = await rpc<{ status: AcceptStatus; name: string | null }[]>("accept_invite", { p_code: code });
  const row = rows?.[0];
  return { status: row?.status ?? "not_found", name: row?.name ?? null };
}

export const removeFriend = (friendId: string) => rpc<null>("remove_friend", { p_friend: friendId });
export const sendNudge = (friendId: string) =>
  rpc<NudgeResult>("send_nudge", { p_to: friendId, p_tz: viewerTimeZone() });
export const markNudgesSeen = (ids: number[]) => rpc<null>("mark_nudges_seen", { p_ids: ids });
export const sharePlan = (friendIds: string[], plan: unknown) =>
  rpc<number>("share_plan", { p_to: friendIds, p_plan: plan });
export const respondToShare = (shareId: string, status: "saved" | "dismissed") =>
  rpc<null>("respond_plan_share", { p_id: shareId, p_status: status });
