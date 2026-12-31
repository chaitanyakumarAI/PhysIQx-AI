import { beforeEach, describe, expect, it } from "vitest";
import { addDaysIso, todayIso } from "@/lib/dates";
import type { InboxItem } from "@/lib/notifications";
import { isUnread, useNotificationStore } from "./notificationStore";

const item = (id: string, date: string): InboxItem => ({
  id,
  kind: "cheer",
  category: "social",
  title: id,
  body: "",
  href: "/compete",
  date,
});

describe("notificationStore", () => {
  beforeEach(() => {
    useNotificationStore.setState({ isOpen: false, filter: "all", readIds: [], dismissedIds: [], social: [], startedOn: null });
  });

  it("counts events from before this device's inbox began as read", () => {
    useNotificationStore.getState().start("2026-12-10");
    useNotificationStore.getState().start("2026-12-20"); // only the first look counts
    const state = useNotificationStore.getState();
    expect(state.startedOn).toBe("2026-12-10");
    expect(isUnread(item("old", "2026-12-01"), state)).toBe(false);
    expect(isUnread(item("new", "2026-12-12"), state)).toBe(true);
  });

  it("marks everything listed as read and forgets dismissals that left the list", () => {
    const store = useNotificationStore.getState();
    store.dismiss("gone");
    store.dismiss("kept");
    useNotificationStore.getState().markAllRead(["kept", "a", "b"]);
    const state = useNotificationStore.getState();
    expect(state.readIds).toEqual(["kept", "a", "b"]);
    expect(state.dismissedIds).toEqual(["kept"]);
  });

  it("remembers friends' items once and drops them after 30 days", () => {
    const today = todayIso();
    const fresh = item("cheer:1", today);
    const stale = item("cheer:0", addDaysIso(today, -45));
    useNotificationStore.getState().rememberSocial([fresh, stale, fresh]);
    expect(useNotificationStore.getState().social.map((entry) => entry.id)).toEqual(["cheer:1"]);
  });
});
