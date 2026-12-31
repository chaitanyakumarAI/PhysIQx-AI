"use client";

import { useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useFriends } from "@/features/friends/lib/friendsStore";
import { useActiveSessionInfo, useLedger, useStoresHydrated, useTodayIso } from "@/features/shared/hooks/useAthlete";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_SWITCHES,
  deriveInbox,
  sortInbox,
  type InboxItem,
} from "@/lib/notifications";
import { resolveTodaysWorkout } from "@/lib/workoutPlan";
import { isUnread, useNotificationStore } from "@/store/notificationStore";
import { useProfileStore } from "@/store/profileStore";
import { socialInboxItems } from "../lib/socialInbox";

export interface Inbox {
  /** Visible items: "now" first, then newest first. */
  items: InboxItem[];
  /** Every item, dismissed ones included (for pruning read state). */
  allIds: string[];
  unreadIds: Set<string>;
  todayIso: string;
  ready: boolean;
}

const SOCIAL_SWITCH: Partial<Record<InboxItem["kind"], string>> = {
  cheer: NOTIFICATION_SWITCHES.friends,
  nudge: NOTIFICATION_SWITCHES.friends,
  share: NOTIFICATION_SWITCHES.friends,
  circle: NOTIFICATION_SWITCHES.circle,
};

/** The athlete's inbox (lib/notifications) with friends' items and read state. */
export function useInbox(): Inbox {
  const hydrated = useStoresHydrated();
  const { ledger, activePlan, demo } = useLedger();
  const today = useTodayIso();
  const activeSession = useActiveSessionInfo();
  const preferences = useProfileStore((state) => state.notificationPreferences) ?? DEFAULT_NOTIFICATION_PREFERENCES;
  const friends = useFriends();
  const store = useNotificationStore(
    useShallow((state) => ({
      readIds: state.readIds,
      dismissedIds: state.dismissedIds,
      social: state.social,
      startedOn: state.startedOn,
      start: state.start,
      rememberSocial: state.rememberSocial,
    })),
  );

  const own = useMemo(
    () =>
      deriveInbox({
        ledger,
        todayIso: today,
        hour: new Date().getHours(),
        todaysWorkout: resolveTodaysWorkout(activePlan, ledger.sessions, today),
        activeSession: demo ? null : activeSession,
        preferences,
      }),
    [ledger, activePlan, today, activeSession, demo, preferences],
  );

  const liveSocial = useMemo(
    () => (demo ? [] : socialInboxItems(friends.inbox, friends.feed, preferences)),
    [demo, friends.inbox, friends.feed, preferences],
  );

  const { start, rememberSocial } = store;
  useEffect(() => {
    if (hydrated) start(today);
  }, [hydrated, start, today]);
  useEffect(() => {
    if (liveSocial.length > 0) rememberSocial(liveSocial);
  }, [liveSocial, rememberSocial]);

  return useMemo(() => {
    const switchOn = (item: InboxItem) => {
      const key = SOCIAL_SWITCH[item.kind];
      return !key || (preferences[key] ?? DEFAULT_NOTIFICATION_PREFERENCES[key] ?? true);
    };
    const social = new Map<string, InboxItem>();
    for (const item of [...(demo ? [] : store.social), ...liveSocial]) {
      if (switchOn(item)) social.set(item.id, item);
    }
    const now = own.filter((item) => item.category === "now");
    const rest = sortInbox([...own.filter((item) => item.category !== "now"), ...social.values()]);
    const all = [...now, ...rest];
    const items = all.filter((item) => !store.dismissedIds.includes(item.id));
    return {
      items,
      allIds: all.map((item) => item.id),
      unreadIds: new Set(items.filter((item) => isUnread(item, store)).map((item) => item.id)),
      todayIso: today,
      ready: hydrated,
    };
  }, [own, liveSocial, store, demo, preferences, today, hydrated]);
}
