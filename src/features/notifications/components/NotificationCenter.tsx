"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarCheck,
  CheckCircle2,
  Dumbbell,
  Flame,
  Hand,
  PartyPopper,
  Play,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Stamp,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { iconSize } from "@/constants/icons";
import { parseLocalIso, weekMondayIso } from "@/lib/dates";
import { groupInbox, type InboxItem, type InboxKind } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { useNotificationStore, type InboxFilter } from "@/store/notificationStore";
import { useInbox } from "../hooks/useInbox";

const KIND_STYLE: Record<InboxKind, { icon: LucideIcon; tile: string }> = {
  resume: { icon: Play, tile: "bg-brand text-background" },
  "streak-risk": { icon: Flame, tile: "bg-warning/15 text-warning" },
  "workout-open": { icon: Dumbbell, tile: "bg-warning/15 text-warning" },
  pr: { icon: Trophy, tile: "bg-brand/15 text-brand" },
  quest: { icon: CheckCircle2, tile: "bg-brand/15 text-brand" },
  sweep: { icon: Sparkles, tile: "bg-brand/15 text-brand" },
  stamp: { icon: Stamp, tile: "bg-legendary/15 text-legendary" },
  "week-goal": { icon: CalendarCheck, tile: "bg-brand/15 text-brand" },
  "iron12-week": { icon: Shield, tile: "bg-brand/15 text-brand" },
  "iron12-done": { icon: Shield, tile: "bg-legendary/15 text-legendary" },
  streak: { icon: Flame, tile: "bg-brand/15 text-brand" },
  cheer: { icon: PartyPopper, tile: "bg-info/15 text-info" },
  nudge: { icon: Hand, tile: "bg-info/15 text-info" },
  share: { icon: Share2, tile: "bg-info/15 text-info" },
  circle: { icon: Users, tile: "bg-info/15 text-info" },
};

const FILTERS: { id: InboxFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "progress", label: "Progress" },
  { id: "social", label: "Friends" },
];

/** "5m" or "3h" today, the weekday this week, the date before that. */
function timeLabel(item: InboxItem, todayIso: string): string | null {
  if (item.date !== todayIso) {
    const date = parseLocalIso(item.date);
    return item.date >= weekMondayIso(todayIso)
      ? date.toLocaleDateString("en-US", { weekday: "short" })
      : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  if (!item.at) return null;
  const minutes = Math.floor((Date.now() - new Date(item.at).getTime()) / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h`;
}

function InboxRow({
  item,
  unread,
  todayIso,
  onOpen,
  onDismiss,
}: {
  item: InboxItem;
  unread: boolean;
  todayIso: string;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const { icon: Icon, tile } = KIND_STYLE[item.kind];
  const time = timeLabel(item, todayIso);
  return (
    <li className={cn("relative flex items-stretch rounded-2xl transition-colors", unread ? "bg-brand/[0.06]" : "hover:bg-white/[0.03]")}>
      <Link
        href={item.href}
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl py-3 pl-3 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/60"
      >
        <span className={cn("relative grid size-10 shrink-0 place-items-center rounded-xl", tile)}>
          <Icon size={iconSize.sm} aria-hidden />
          {unread && (
            <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand ring-2 ring-surface" aria-label="New" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold leading-snug">{item.title}</span>
            {time && <span className="shrink-0 text-[11px] tabular-nums text-foreground-muted">{time}</span>}
          </span>
          <span className="text-xs leading-relaxed text-foreground-secondary">{item.body}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={`Dismiss: ${item.title}`}
        className="grid w-9 shrink-0 place-items-center rounded-2xl text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/60"
      >
        <X size={14} aria-hidden />
      </button>
    </li>
  );
}

/** The open sheet. Mounted only while open, so the inbox is derived only then. */
function InboxSheet() {
  const closeDrawer = useNotificationStore((state) => state.closeDrawer);
  const filter = useNotificationStore((state) => state.filter);
  const setFilter = useNotificationStore((state) => state.setFilter);
  const markAllRead = useNotificationStore((state) => state.markAllRead);
  const dismiss = useNotificationStore((state) => state.dismiss);
  const inbox = useInbox();
  const titleId = useId();

  // What was new when the sheet opened stays marked until it closes.
  const [newIds, setNewIds] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (inbox.ready && newIds === null) setNewIds(inbox.unreadIds);
  }, [inbox.ready, inbox.unreadIds, newIds]);
  const highlighted = newIds ?? inbox.unreadIds;

  // Closing counts as having seen everything listed: once, on close, with
  // the list as it was then (marking read changes the list itself).
  const listed = useRef<string[] | null>(null);
  useEffect(() => {
    if (inbox.ready) listed.current = inbox.allIds;
  }, [inbox.ready, inbox.allIds]);
  useEffect(
    () => () => {
      if (listed.current) markAllRead(listed.current);
    },
    [markAllRead],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeDrawer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeDrawer]);

  const hasProgress = inbox.items.some((item) => item.category === "progress");
  const hasSocial = inbox.items.some((item) => item.category === "social");
  const showFilters = hasProgress && hasSocial;
  const activeFilter = showFilters ? filter : "all";
  const visible = useMemo(
    () =>
      inbox.items.filter(
        (item) => activeFilter === "all" || item.category === "now" || item.category === activeFilter,
      ),
    [inbox.items, activeFilter],
  );
  const groups = groupInbox(visible, inbox.todayIso);
  const newCount = inbox.items.filter((item) => highlighted.has(item.id)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[90] flex items-end justify-end bg-black/70 backdrop-blur-sm sm:items-start sm:p-4"
      onClick={closeDrawer}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[88dvh] w-full flex-col rounded-t-3xl border border-white/[0.08] bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl animate-in slide-in-from-bottom duration-200 sm:max-h-[calc(100dvh-2rem)] sm:max-w-md sm:rounded-3xl sm:pb-0 sm:slide-in-from-right"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15 sm:hidden" aria-hidden />

        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-xl font-bold">
              Notifications
            </h2>
            <p className="text-xs text-foreground-secondary">
              {newCount > 0 ? `${newCount} new` : inbox.items.length > 0 ? "You're up to date" : "Nothing here yet"}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close notifications"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-white/[0.06] text-foreground-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
          >
            <X size={iconSize.xs} aria-hidden />
          </button>
        </div>

        {showFilters && (
          <div className="flex gap-1.5 px-5 pb-3" role="tablist" aria-label="Show">
            {FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === option.id}
                onClick={() => setFilter(option.id)}
                className={cn(
                  "min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors",
                  activeFilter === option.id
                    ? "bg-foreground text-background"
                    : "bg-white/[0.05] text-foreground-secondary hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {!inbox.ready ? null : groups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-white/[0.05] text-foreground-secondary">
                <Bell size={iconSize.md} aria-hidden />
              </span>
              <p className="font-display font-bold">Nothing new yet</p>
              <p className="max-w-[17rem] text-xs leading-relaxed text-foreground-secondary">
                New personal records, finished quests, stamps, Iron 12 weeks and cheers from friends show up here.
              </p>
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.label} aria-label={group.label} className="mb-2">
                <h3 className="px-2 pb-1.5 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-muted">
                  {group.label}
                </h3>
                <ul className="flex flex-col gap-1">
                  {group.items.map((item) => (
                    <InboxRow
                      key={item.id}
                      item={item}
                      unread={highlighted.has(item.id)}
                      todayIso={inbox.todayIso}
                      onOpen={closeDrawer}
                      onDismiss={() => dismiss(item.id)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <div className="border-t border-white/[0.06] px-5 py-3">
          <Link
            href="/profile/settings/notifications"
            onClick={closeDrawer}
            className="flex min-h-10 items-center justify-center gap-2 text-xs font-semibold text-foreground-secondary transition-colors hover:text-foreground"
          >
            <Settings size={14} aria-hidden />
            Notification settings
          </Link>
        </div>
      </div>
    </div>
  );
}

export function NotificationCenter() {
  const isOpen = useNotificationStore((state) => state.isOpen);
  return isOpen ? <InboxSheet /> : null;
}
