import { localIsoFromTimestamp } from "@/lib/dates";
import { DEFAULT_NOTIFICATION_PREFERENCES, NOTIFICATION_SWITCHES, type InboxItem } from "@/lib/notifications";
import { postAction } from "@/features/friends/lib/feed";
import type { FeedPost, FriendsInbox } from "@/features/friends/types";

const on = (preferences: Record<string, boolean>, key: string) =>
  preferences[key] ?? DEFAULT_NOTIFICATION_PREFERENCES[key] ?? true;

/**
 * What friends did for or near you, as inbox items: cheers on your
 * milestones, nudges, shared plans, and (if switched on) their own
 * milestones. The server forgets seen items, so the store remembers these.
 */
export function socialInboxItems(
  inbox: FriendsInbox,
  feed: readonly FeedPost[],
  preferences: Record<string, boolean>,
): InboxItem[] {
  const items: InboxItem[] = [];
  if (on(preferences, NOTIFICATION_SWITCHES.friends)) {
    for (const cheer of inbox.cheers) {
      items.push({
        id: `cheer:${cheer.key}:${cheer.fromId}`,
        kind: "cheer",
        category: "social",
        title: `${cheer.name} cheered you on`,
        body: "They saw one of your milestones in the circle.",
        href: "/compete",
        date: localIsoFromTimestamp(cheer.createdAt),
        at: cheer.createdAt,
      });
    }
    for (const nudge of inbox.nudges) {
      items.push({
        id: `nudge:${nudge.id}`,
        kind: "nudge",
        category: "social",
        title: `${nudge.name} nudged you`,
        body: "A friendly push to get a session in.",
        href: "/train",
        date: localIsoFromTimestamp(nudge.createdAt),
        at: nudge.createdAt,
      });
    }
    for (const share of inbox.shares) {
      items.push({
        id: `share:${share.id}`,
        kind: "share",
        category: "social",
        title: `${share.name} shared a plan with you`,
        body: "Open it on Home to look it over or save it.",
        href: "/home",
        date: localIsoFromTimestamp(share.createdAt),
        at: share.createdAt,
      });
    }
  }
  if (on(preferences, NOTIFICATION_SWITCHES.circle)) {
    for (const post of feed) {
      if (post.isMe) continue;
      items.push({
        id: `circle:${post.key}`,
        kind: "circle",
        category: "social",
        title: post.name,
        body: `${postAction(post).replace(/^./, (first) => first.toUpperCase())}.`,
        href: "/compete",
        date: localIsoFromTimestamp(post.happenedAt),
        at: post.happenedAt,
      });
    }
  }
  return items;
}
