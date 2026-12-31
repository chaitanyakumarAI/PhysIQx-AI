"use client";

import { useEffect, useMemo, useState } from "react";
import { Share2, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { iconSize } from "@/constants/icons";
import { addDaysIso, parseLocalIso } from "@/lib/dates";
import {
  IRON12_NEEDED,
  IRON12_WEEKS,
  canJoinIron12,
  iron12StartFor,
  iron12Target,
  latestIron12,
  type Iron12Progress,
  type Iron12Week,
} from "@/lib/gamification/iron12";
import { cn } from "@/lib/utils";
import { useProfileStore } from "@/store/profileStore";
import { shareIron12Image } from "../lib/iron12ShareImage";
import type { Ledger } from "@/types/ledger";

const DISMISS_KEY = "physiqx-iron12-invite";
const DISMISS_DAYS = 30;
/** A finished run stays on Home this long before the invite returns. */
const FINISHED_SHOWN_DAYS = 14;

interface Iron12CardProps {
  ledger: Ledger;
  todayIso: string;
  /** Sample data: show the run, but nothing can be joined or left. */
  readOnly?: boolean;
}

const shortDate = (iso: string) =>
  parseLocalIso(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

const CELL: Record<Iron12Week["state"], string> = {
  done: "bg-brand text-background",
  missed: "bg-foreground/[0.08] text-foreground-muted line-through",
  current: "border-2 border-brand/80 text-brand",
  upcoming: "bg-white/[0.04] text-foreground-muted",
};

const WEEK_LABEL: Record<Iron12Week["state"], string> = {
  done: "banked",
  missed: "missed",
  current: "this week",
  upcoming: "to come",
};

/** The twelve weeks as numbered cells: banked, missed, this week, to come. */
function WeekGrid({ weeks }: { weeks: Iron12Week[] }) {
  return (
    <ol className="grid grid-cols-12 gap-1" aria-label="Iron 12 weeks">
      {weeks.map((week) => (
        <li
          key={week.index}
          className={cn(
            "grid h-7 place-items-center rounded-md text-[10px] font-bold tabular-nums",
            CELL[week.state],
          )}
          aria-label={`Week ${week.index}: ${WEEK_LABEL[week.state]}`}
        >
          {week.index}
        </li>
      ))}
    </ol>
  );
}

/** The invite's picture of the deal: ten weeks to bank, two that can slip. */
function InviteGrid() {
  return (
    <div className="flex flex-col gap-1.5">
      <ol className="grid grid-cols-12 gap-1" aria-hidden>
        {Array.from({ length: IRON12_WEEKS }, (_, index) => (
          <li
            key={index}
            className={cn(
              "grid h-7 place-items-center rounded-md text-[10px] font-bold tabular-nums",
              index < IRON12_NEEDED
                ? "border border-brand/35 bg-brand/[0.08] text-brand/80"
                : "border border-dashed border-white/15 text-foreground-muted",
            )}
          >
            {index + 1}
          </li>
        ))}
      </ol>
      <div className="flex justify-between text-[11px] text-foreground-secondary">
        <span>{IRON12_NEEDED} weeks to bank</span>
        <span>{IRON12_WEEKS - IRON12_NEEDED} can slip</span>
      </div>
    </div>
  );
}

function useInviteDismissed(todayIso: string): [boolean, () => void] {
  const [dismissedOn, setDismissedOn] = useState<string | null>(null);
  useEffect(() => {
    setDismissedOn(window.localStorage.getItem(DISMISS_KEY));
  }, []);
  const dismissed = !!dismissedOn && addDaysIso(dismissedOn, DISMISS_DAYS) > todayIso;
  return [
    dismissed,
    () => {
      window.localStorage.setItem(DISMISS_KEY, todayIso);
      setDismissedOn(todayIso);
    },
  ];
}

function Header({ title, subtitle, pill }: { title: string; subtitle: string; pill?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand">
          <Shield size={iconSize.sm} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-tight">{title}</h3>
          <p className="mt-0.5 text-xs text-foreground-secondary">{subtitle}</p>
        </div>
      </div>
      {pill && (
        <span className="shrink-0 rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-semibold tabular-nums text-foreground-secondary">
          {pill}
        </span>
      )}
    </div>
  );
}

/** The current run: where each week stands, this week's days, share and leave. */
function RunView({ progress, todayIso, readOnly }: { progress: Iron12Progress; todayIso: string; readOnly: boolean }) {
  const leaveIron12 = useProfileStore((state) => state.leaveIron12);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const { status, weeks, target, banked, missed, currentWeek, run } = progress;
  const thisWeek = currentWeek ? weeks[currentWeek - 1] : undefined;
  const lastBanked = [...weeks].reverse().find((week) => week.countedOn);
  const spare = IRON12_WEEKS - IRON12_NEEDED - missed;

  const title = status === "completed" ? "Iron 12 complete" : "Iron 12";
  const pill =
    status === "upcoming" ? "Starts soon" : status === "completed" ? `${banked} weeks` : `Week ${currentWeek} of ${IRON12_WEEKS}`;
  const subtitle =
    status === "upcoming"
      ? `Week 1 starts ${shortDate(run.startedOn)}`
      : `${banked} of ${IRON12_NEEDED} weeks banked`;
  const spareLine =
    spare > 0
      ? `You can miss ${spare} more ${spare === 1 ? "week" : "weeks"}.`
      : thisWeek?.countedOn
        ? "Every week counts from here."
        : "No weeks to spare: this one counts.";

  async function share() {
    setSharing(true);
    setShareNote(null);
    try {
      const result = await shareIron12Image(
        progress,
        status === "completed" ? { kind: "finish" } : { kind: "week", week: lastBanked!.index },
      );
      if (result === "downloaded") setShareNote("Image saved. Share it from your downloads.");
    } catch {
      setShareNote("Couldn't make the image right now.");
    } finally {
      setSharing(false);
    }
  }

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <Header title={title} subtitle={subtitle} pill={pill} />
      <WeekGrid weeks={weeks} />
      {status === "active" && thisWeek && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.03] p-3">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className={cn("font-semibold", thisWeek.countedOn && "text-brand")}>
              {thisWeek.countedOn ? "This week is banked" : "This week"}
            </span>
            <span className="text-xs tabular-nums text-foreground-secondary">
              {Math.min(thisWeek.activeDays, target)} / {target} days
            </span>
          </div>
          <ProgressBar
            value={thisWeek.activeDays}
            max={target}
            size="md"
            aria-label={`This week: ${thisWeek.activeDays} of ${target} days`}
          />
          <p className="text-[11px] text-foreground-secondary">{spareLine}</p>
        </div>
      )}
      {status === "upcoming" && (
        <p className="text-sm text-foreground-secondary">
          Train {target} {target === 1 ? "day" : "days"} a week. Rest days are part of it.
        </p>
      )}
      {status === "completed" && (
        <p className="text-sm text-foreground-secondary">{banked} weeks banked. That&apos;s the habit, built.</p>
      )}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          {(status === "completed" || (status === "active" && lastBanked)) && (
            <Button size="sm" variant="secondary" onClick={share} disabled={sharing}>
              <Share2 size={iconSize.xs} aria-hidden />
              {sharing ? "Preparing…" : status === "completed" ? "Share" : `Share week ${lastBanked!.index}`}
            </Button>
          )}
          {status !== "completed" &&
            (confirmLeave ? (
              <>
                <span className="text-xs text-foreground-secondary">Leave Iron 12?</span>
                <Button size="sm" variant="ghost" onClick={() => leaveIron12(todayIso)}>
                  Leave
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmLeave(false)}>
                  Keep going
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirmLeave(true)}>
                Leave
              </Button>
            ))}
        </div>
      )}
      {shareNote && (
        <p role="status" className="text-xs text-foreground-secondary">
          {shareNote}
        </p>
      )}
    </Card>
  );
}

/**
 * Iron 12 on Home (lib/gamification/iron12): the invite, or the run in
 * progress as a 12-week grid. Joining stores only the start Monday; it
 * syncs with the profile and friends see it in the circle feed.
 */
export function Iron12Card({ ledger, todayIso, readOnly = false }: Iron12CardProps) {
  const joinIron12 = useProfileStore((state) => state.joinIron12);
  const progress = useMemo(() => latestIron12(ledger, todayIso), [ledger, todayIso]);
  const [dismissed, dismiss] = useInviteDismissed(todayIso);

  const recentlyFinished =
    progress?.status === "completed" && addDaysIso(progress.completedOn!, FINISHED_SHOWN_DAYS) >= todayIso;
  if (progress && (!canJoinIron12(progress) || recentlyFinished)) {
    return <RunView progress={progress} todayIso={todayIso} readOnly={readOnly} />;
  }
  if (readOnly || dismissed) return null;

  const start = iron12StartFor(todayIso);
  const target = iron12Target(ledger.profile.trainingDaysPerWeek);
  const ended = progress && ["out", "ended"].includes(progress.status);

  const startsThisWeek = start <= todayIso;

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <Header
        title="Iron 12"
        subtitle={`${target} ${target === 1 ? "day" : "days"} a week · ${startsThisWeek ? "starts this week" : `starts ${shortDate(start)}`}`}
      />
      <InviteGrid />
      <p className="text-sm text-foreground-secondary">
        {ended ? `Last run: ${progress!.banked} of ${IRON12_NEEDED} weeks. Every run makes the next one easier. ` : ""}
        Rest days are part of the plan. Friends see your weeks.
        {startsThisWeek && " Days you've trained since Monday count."}
      </p>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={() => joinIron12(start)}>
          {ended ? "Start again" : "Join Iron 12"}
        </Button>
        <Button size="sm" variant="ghost" onClick={dismiss}>
          Not now
        </Button>
      </div>
    </Card>
  );
}
