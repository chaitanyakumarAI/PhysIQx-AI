import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addDaysIso, todayIso } from "@/lib/dates";
import { INBOX_DAYS, type InboxItem } from "@/lib/notifications";

export type InboxFilter = "all" | "progress" | "social";

/**
 * The inbox itself is derived (lib/notifications); this keeps only what the
 * derivation can't know: what's been read or dismissed, friends' items the
 * server has already forgotten, and when this device's inbox began (older
 * events count as read, so the first open isn't a wall of unread).
 */
interface NotificationState {
  isOpen: boolean;
  filter: InboxFilter;
  readIds: string[];
  dismissedIds: string[];
  /** Social items seen from the friends inbox, kept for INBOX_DAYS. */
  social: InboxItem[];
  /** The day this device's inbox started; null until the first look. */
  startedOn: string | null;

  openDrawer: () => void;
  closeDrawer: () => void;
  setFilter: (filter: InboxFilter) => void;
  start: (todayIso: string) => void;
  /** Everything on the list now has been seen; ids that left it are pruned. */
  markAllRead: (ids: string[]) => void;
  dismiss: (id: string) => void;
  rememberSocial: (items: InboxItem[]) => void;
}

export function isUnread(item: InboxItem, state: Pick<NotificationState, "readIds" | "startedOn">): boolean {
  if (state.readIds.includes(item.id)) return false;
  return state.startedOn === null || item.date >= state.startedOn;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      isOpen: false,
      filter: "all",
      readIds: [],
      dismissedIds: [],
      social: [],
      startedOn: null,

      openDrawer: () => set({ isOpen: true }),
      closeDrawer: () => set({ isOpen: false }),
      setFilter: (filter) => set({ filter }),
      start: (today) => {
        if (get().startedOn === null) set({ startedOn: today });
      },

      markAllRead: (ids) =>
        set((state) => {
          const keep = new Set(ids);
          const same = ids.length === state.readIds.length && ids.every((id) => state.readIds.includes(id));
          if (same && state.dismissedIds.every((id) => keep.has(id))) return state;
          return {
            readIds: ids,
            dismissedIds: state.dismissedIds.filter((id) => keep.has(id)),
          };
        }),

      dismiss: (id) =>
        set((state) => ({
          dismissedIds: state.dismissedIds.includes(id) ? state.dismissedIds : [...state.dismissedIds, id],
          readIds: state.readIds.includes(id) ? state.readIds : [...state.readIds, id],
        })),

      rememberSocial: (items) =>
        set((state) => {
          const since = addDaysIso(todayIso(), -(INBOX_DAYS - 1));
          const byId = new Map(state.social.map((item) => [item.id, item]));
          let changed = false;
          for (const item of items) {
            if (!byId.has(item.id)) {
              byId.set(item.id, item);
              changed = true;
            }
          }
          const kept = [...byId.values()].filter((item) => item.date >= since);
          if (!changed && kept.length === state.social.length) return state;
          return { social: kept };
        }),
    }),
    {
      name: "physiqx-notifications-store-v1",
      version: 2,
      // v1 stored a fixed sample inbox and its ids; the inbox is derived now.
      migrate: () => ({ readIds: [], dismissedIds: [], social: [], startedOn: null }),
      partialize: (state) => ({
        readIds: state.readIds,
        dismissedIds: state.dismissedIds,
        social: state.social,
        startedOn: state.startedOn,
      }),
    },
  ),
);
