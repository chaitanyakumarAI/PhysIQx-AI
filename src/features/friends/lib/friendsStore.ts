import { useEffect, useSyncExternalStore } from "react";
import { useSyncState } from "@/lib/sync/pullClient";
import {
  FriendsUnavailableError,
  acceptInvite,
  fetchCircle,
  fetchFeed,
  fetchInbox,
  fetchInviteCode,
  markCheersSeen,
  markNudgesSeen,
  removeFriend,
  resetInviteCode,
  respondToShare,
  sendNudge,
  sharePlan,
  toggleCheer,
} from "../api/friendsApi";
import type { AcceptStatus, CircleMember, FeedPost, FriendsInbox, NudgeResult } from "../types";

export type FriendsStatus = "idle" | "loading" | "ready" | "offline" | "unavailable" | "error";

export interface FriendsState {
  account: string | null;
  status: FriendsStatus;
  members: CircleMember[];
  inbox: FriendsInbox;
  /** Milestones from you and your circle, newest first. */
  feed: FeedPost[];
  inviteCode: string | null;
  /** When the circle was last loaded (ms), from the server or the cache. */
  updatedAt: number | null;
}

const EMPTY_INBOX: FriendsInbox = { nudges: [], shares: [], cheers: [] };
const INITIAL: FriendsState = {
  account: null,
  status: "idle",
  members: [],
  inbox: EMPTY_INBOX,
  feed: [],
  inviteCode: null,
  updatedAt: null,
};
/** Screens ask on mount; within this window they reuse what's loaded. */
const FRESH_MS = 30_000;
/** Cleared with the rest of the account's data on sign-out (lib/sync/pullClient). */
export const CIRCLE_CACHE_PREFIX = "physiqx-circle:";
const cacheKey = (account: string) => `${CIRCLE_CACHE_PREFIX}${account}`;

let state: FriendsState = INITIAL;
const listeners = new Set<() => void>();
/** The request in flight, and whose it is. */
let inflight: { account: string; promise: Promise<void> } | null = null;

function set(patch: Partial<FriendsState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function readCache(account: string): { members: CircleMember[]; at: number } | null {
  try {
    const raw = window.localStorage.getItem(cacheKey(account));
    const parsed = raw ? (JSON.parse(raw) as { members?: unknown; at?: unknown }) : null;
    return parsed && Array.isArray(parsed.members) && typeof parsed.at === "number"
      ? { members: parsed.members as CircleMember[], at: parsed.at }
      : null;
  } catch {
    return null;
  }
}

function writeCache(account: string, members: CircleMember[]) {
  try {
    window.localStorage.setItem(cacheKey(account), JSON.stringify({ members, at: Date.now() }));
  } catch {
    // Storage full: the board just loads from the server next time.
  }
}

/** Loads the circle and inbox for this account (deduplicated; `force` skips the freshness window). */
export function refreshFriends(account: string | null, force = false): Promise<void> {
  if (!account) {
    if (state.account !== null) set(INITIAL);
    return Promise.resolve();
  }
  if (state.account !== account) {
    const cached = readCache(account);
    set({ ...INITIAL, account, members: cached?.members ?? [], updatedAt: cached?.at ?? null });
  }
  if (!force && state.status === "ready" && state.updatedAt && Date.now() - state.updatedAt < FRESH_MS) {
    return Promise.resolve();
  }
  if (inflight?.account === account) {
    // A forced refresh (after add or remove) must see the change: run again after this one.
    return force ? inflight.promise.then(() => refreshFriends(account, true)) : inflight.promise;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    set({ status: "offline" });
    return Promise.resolve();
  }
  if (state.status !== "ready") set({ status: "loading" });
  const promise: Promise<void> = Promise.all([fetchCircle(), fetchInbox(), fetchFeed().catch(() => state.feed)])
    .then(([members, inbox, feed]) => {
      if (state.account !== account) return;
      writeCache(account, members);
      set({ members, inbox, feed, status: "ready", updatedAt: Date.now() });
    })
    .catch((error: unknown) => {
      if (state.account !== account) return;
      if (error instanceof FriendsUnavailableError) set({ status: "unavailable" });
      else set({ status: navigator.onLine ? "error" : "offline" });
    })
    .finally(() => {
      if (inflight?.promise === promise) inflight = null;
    });
  inflight = { account, promise };
  return promise;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The circle, inbox and invite code for the signed-in athlete, loaded on
 * first use, when the account changes, and when the app comes back to the
 * foreground. Guests get the idle state.
 */
export function useFriends(): FriendsState {
  const { account } = useSyncState();
  const snapshot = useSyncExternalStore(subscribe, () => state, () => INITIAL);

  useEffect(() => {
    void refreshFriends(account);
    if (!account) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshFriends(account);
    };
    const onOnline = () => void refreshFriends(account, true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [account]);

  return snapshot.account === account ? snapshot : { ...INITIAL, account };
}

// --- Actions --------------------------------------------------------------

export async function nudgeFriend(friendId: string): Promise<NudgeResult> {
  const result = await sendNudge(friendId);
  if (result === "sent" || result === "too_soon") {
    const at = new Date().toISOString();
    set({ members: state.members.map((m) => (m.id === friendId ? { ...m, nudgedByMeAt: m.nudgedByMeAt ?? at } : m)) });
  } else {
    void refreshFriends(state.account, true);
  }
  return result;
}

export async function addFriendByCode(code: string): Promise<{ status: AcceptStatus; name: string | null }> {
  const result = await acceptInvite(code);
  if (result.status === "added") await refreshFriends(state.account, true);
  return result;
}

export async function removeFromCircle(friendId: string): Promise<void> {
  await removeFriend(friendId);
  set({ members: state.members.filter((m) => m.id !== friendId) });
  void refreshFriends(state.account, true);
}

export async function loadInviteCode(): Promise<string> {
  const code = state.inviteCode ?? (await fetchInviteCode());
  set({ inviteCode: code });
  return code;
}

export async function renewInviteCode(): Promise<string> {
  const code = await resetInviteCode();
  set({ inviteCode: code });
  return code;
}

export async function dismissNudges(ids: number[]): Promise<void> {
  set({ inbox: { ...state.inbox, nudges: state.inbox.nudges.filter((n) => !ids.includes(n.id)) } });
  await markNudgesSeen(ids);
}

/** Takes the share out of the inbox at once; puts it back if the server didn't hear. */
export async function answerShare(shareId: string, status: "saved" | "dismissed"): Promise<void> {
  const share = state.inbox.shares.find((s) => s.id === shareId);
  set({ inbox: { ...state.inbox, shares: state.inbox.shares.filter((s) => s.id !== shareId) } });
  try {
    await respondToShare(shareId, status);
  } catch (error) {
    if (share && !state.inbox.shares.some((s) => s.id === shareId)) {
      set({ inbox: { ...state.inbox, shares: [share, ...state.inbox.shares] } });
    }
    throw error;
  }
}

export const sendPlanToFriends = (friendIds: string[], plan: unknown) => sharePlan(friendIds, plan);

/** Cheers a friend's milestone or takes it back, showing the change at once. */
export async function cheerPost(key: string): Promise<void> {
  const flip = (post: FeedPost): FeedPost =>
    post.key === key
      ? { ...post, cheeredByMe: !post.cheeredByMe, cheers: post.cheers + (post.cheeredByMe ? -1 : 1) }
      : post;
  set({ feed: state.feed.map(flip) });
  try {
    const cheered = await toggleCheer(key);
    // Settle on the server's answer (a second device may have cheered too).
    set({
      feed: state.feed.map((post) =>
        post.key === key && post.cheeredByMe !== cheered
          ? { ...post, cheeredByMe: cheered, cheers: Math.max(0, post.cheers + (cheered ? 1 : -1)) }
          : post,
      ),
    });
  } catch (error) {
    set({ feed: state.feed.map(flip) });
    throw error;
  }
}

export async function dismissCheers(): Promise<void> {
  set({ inbox: { ...state.inbox, cheers: [] } });
  await markCheersSeen();
}
