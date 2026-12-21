"use client";

import { useState } from "react";
import { ClipboardList, Hand } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { dismissNudges, useFriends } from "../lib/friendsStore";
import type { InboxShare } from "../types";
import { MemberAvatar } from "./MemberAvatar";
import { SharedPlanSheet } from "./SharedPlanSheet";

function planSummary(plan: unknown): string {
  const days = (plan as { days?: unknown[] } | null)?.days;
  const name = (plan as { name?: unknown } | null)?.name;
  const label = typeof name === "string" && name.trim() ? name : "A plan";
  return Array.isArray(days) ? `${label} · ${days.length} ${days.length === 1 ? "day" : "days"}` : label;
}

/** Nudges and shared plans from friends. Renders nothing when there's nothing new. */
export function FriendsInboxCard() {
  const { inbox, status } = useFriends();
  const [openShare, setOpenShare] = useState<InboxShare | null>(null);
  const { nudges, shares } = inbox;
  // The sheet outlives the inbox item it opened (saving removes it at once).
  const sheet = <SharedPlanSheet share={openShare} onClose={() => setOpenShare(null)} />;
  if (nudges.length === 0 && shares.length === 0) return sheet;
  const offline = status === "offline";
  const [first] = nudges;
  const others = nudges.length - 1;

  return (
    <section aria-label="From your circle" className="flex flex-col gap-2">
      {first && (
        <div className="flex items-center gap-3 rounded-card border border-brand/30 bg-brand/10 p-4">
          <span className="relative shrink-0">
            <MemberAvatar preset={first.avatarPreset} name={first.name} size="sm" />
            <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-brand text-zinc-950">
              <Hand size={12} aria-hidden />
            </span>
          </span>
          <p className="flex-1 text-sm">
            <span className="font-semibold">
              {first.name}
              {others > 0 ? ` and ${others} ${others === 1 ? "other" : "others"}` : ""}
            </span>{" "}
            nudged you. Time to train?
          </p>
          <Button
            variant="secondary"
            size="sm"
            disabled={offline}
            onClick={() => void dismissNudges(nudges.map((n) => n.id)).catch(() => undefined)}
          >
            Got it
          </Button>
        </div>
      )}
      {shares.map((share) => (
        <div key={share.id} className="flex items-center gap-3 rounded-card border border-border/60 bg-surface p-4">
          <span className="relative shrink-0">
            <MemberAvatar preset={share.avatarPreset} name={share.name} size="sm" />
            <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-info text-zinc-950">
              <ClipboardList size={12} aria-hidden />
            </span>
          </span>
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">{share.name}</span> shared a plan
            <span className="block truncate text-foreground-secondary">{planSummary(share.plan)}</span>
          </p>
          <Button size="sm" onClick={() => setOpenShare(share)} disabled={offline}>
            View
          </Button>
        </div>
      ))}
      {sheet}
    </section>
  );
}
