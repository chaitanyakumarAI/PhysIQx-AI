import { daysBetweenIso } from "@/lib/dates";
import type { CircleMember, RankedMember } from "../types";

/** The code alphabet: no 0/O or 1/I to misread. */
const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export function adherenceOf(member: Pick<CircleMember, "daysThisWeek" | "weeklyTarget">): number {
  return Math.min(1, member.daysThisWeek / Math.max(1, member.weeklyTarget));
}

/**
 * The board order: share of this week's plan done (a beginner on 3 days
 * a week can lead an advanced lifter on 6), then days, then who trained
 * today, then name. Equal adherence and days share a rank (1, 1, 3).
 * People keeping their days private come last, unranked.
 */
export function rankCircle(members: readonly CircleMember[]): RankedMember[] {
  const sorted = members
    .map((member): RankedMember => ({
      ...member,
      adherence: member.sharesDays ? adherenceOf(member) : 0,
      rank: null,
    }))
    .sort(
      (a, b) =>
        Number(b.sharesDays) - Number(a.sharesDays) ||
        b.adherence - a.adherence ||
        b.daysThisWeek - a.daysThisWeek ||
        Number(b.trainedToday) - Number(a.trainedToday) ||
        a.name.localeCompare(b.name),
    );
  sorted.forEach((member, index) => {
    if (!member.sharesDays) return;
    const previous = sorted[index - 1];
    member.rank =
      previous && previous.adherence === member.adherence && previous.daysThisWeek === member.daysThisWeek
        ? previous.rank
        : index + 1;
  });
  return sorted;
}

export type NudgeState = "available" | "nudged" | "trained_today" | "week_done" | "self";

/**
 * Mirrors send_nudge's rules, so the button never offers a nudge the
 * server refuses. Private members can always be nudged (refusing would
 * reveal whether they trained).
 */
export function nudgeStateOf(member: CircleMember): NudgeState {
  if (member.isMe) return "self";
  if (!member.sharesDays) return member.nudgedByMeAt ? "nudged" : "available";
  if (member.trainedToday) return "trained_today";
  if (member.daysThisWeek >= member.weeklyTarget) return "week_done";
  if (member.nudgedByMeAt) return "nudged";
  return "available";
}

/** "abcd-2345 " → "ABCD2345", or null when it can't be a code. */
export function normalizeInviteCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return CODE_RE.test(code) ? code : null;
}

/** "ABCD2345" → "ABCD-2345" for reading aloud or typing. */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function inviteUrl(origin: string, code: string): string {
  return `${origin}/add/${code}`;
}

/** "Today", "Yesterday", "3 days ago", or "Not lately". */
export function lastTrainedLabel(lastTrainedOn: string | null, todayIso: string): string {
  if (!lastTrainedOn) return "Not lately";
  const days = daysBetweenIso(lastTrainedOn, todayIso);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}
