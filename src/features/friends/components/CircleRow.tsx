"use client";

import { Check, Hand, Lock } from "lucide-react";
import { SegmentedProgress } from "@/components/ui/SegmentedProgress";
import { iconSize } from "@/constants/icons";
import { cn } from "@/lib/utils";
import { nudgeStateOf } from "../lib/circle";
import type { RankedMember } from "../types";
import { MemberAvatar } from "./MemberAvatar";

const RANK_TONES = [
  "bg-amber-400 text-zinc-950",
  "bg-zinc-300 text-zinc-950",
  "bg-amber-700 text-white",
];

export interface CircleRowProps {
  member: RankedMember;
  /** Disabled while offline or while this nudge is sending. */
  busy: boolean;
  onNudge: () => void;
  onOpen: () => void;
}

/** One line of the circle board: rank, who, this week's days, and Nudge. */
export function CircleRow({ member, busy, onNudge, onOpen }: CircleRowProps) {
  const state = nudgeStateOf(member);
  const days = `${member.daysThisWeek} of ${member.weeklyTarget} ${member.weeklyTarget === 1 ? "day" : "days"}`;
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-4 py-3",
        member.isMe && "bg-brand/[0.06]",
      )}
    >
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
          (member.rank && RANK_TONES[member.rank - 1]) ||
            "text-foreground-secondary",
        )}
        aria-label={member.rank ? `Rank ${member.rank}` : "Not ranked"}
      >
        {member.rank ?? "–"}
      </span>
      <button
        type="button"
        onClick={onOpen}
        disabled={member.isMe}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-field text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:cursor-default"
      >
        <span className="relative shrink-0">
          <MemberAvatar
            preset={member.avatarPreset}
            name={member.name}
            size="sm"
          />
          {member.trainedToday && (
            <span
              className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-background bg-brand"
              aria-label="Trained today"
              role="img"
            />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-sm font-semibold">
            {member.isMe ? "You" : member.name}
          </span>
          {member.sharesDays ? (
            <span className="flex items-center gap-2">
              <SegmentedProgress
                value={member.daysThisWeek}
                total={member.weeklyTarget}
                label={`${days} this week`}
                className="flex-1"
              />
              <span
                className="shrink-0 text-xs tabular-nums text-foreground-secondary"
                aria-hidden
              >
                {member.daysThisWeek}/{member.weeklyTarget}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-foreground-secondary">
              <Lock size={12} aria-hidden />
              Keeps training days private
            </span>
          )}
        </span>
      </button>
      {state === "available" && (
        <button
          type="button"
          onClick={onNudge}
          disabled={busy}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-brand/50 px-3 text-xs font-bold uppercase tracking-wide text-brand transition-colors hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:opacity-50"
        >
          <Hand size={14} aria-hidden />
          Nudge
        </button>
      )}
      {state === "nudged" && (
        <span className="inline-flex h-9 shrink-0 items-center gap-1 px-2 text-xs font-semibold text-foreground-secondary">
          <Check size={iconSize.xs} aria-hidden />
          Nudged
        </span>
      )}
      {state === "week_done" && (
        <span className="shrink-0 px-2 text-xs font-semibold text-brand">
          Week done
        </span>
      )}
    </div>
  );
}
