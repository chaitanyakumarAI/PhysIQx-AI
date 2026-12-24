"use client";

import { useEffect, useMemo, useState } from "react";
import { Share2, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
  done: "bg-brand",
  missed: "bg-foreground/15",
  current: "border-2 border-brand/70",
  upcoming: "bg-foreground/[0.06]",
};

function WeekGrid({ weeks }: { weeks: Iron12Week[] }) {
  return (
    <ol className="grid grid-cols-12 gap-1" aria-label="Iron 12 weeks">
      {weeks.map((week) => (
        <li
          key={week.index}
          className={cn("h-3 rounded-sm", CELL[week.state])}
          aria-label={`Week ${week.index}: ${week.state === "done" ? "banked" : week.state}`}
        />
      ))}
    </ol>
  );
}

async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  const url = typeof window === "undefined" ? "" : window.location.origin;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Iron 12", text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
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

function Header({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="flex items-center gap-2 font-display text-lg font-bold">
        <Shield size={iconSize.sm} className="text-brand" aria-hidden />
        {title}
      </h3>
      {aside && <span className="text-xs font-semibold tabular-nums text-foreground-secondary">{aside}</span>}
    </div>
  );
}

/** The current run: where each week stands, this week's days, share and leave. */
function RunView({ progress, todayIso, readOnly }: { progress: Iron12Progress; todayIso: string; readOnly: boolean }) {
  const leaveIron12 = useProfileStore((state) => state.leaveIron12);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const { status, weeks, target, banked, missed, currentWeek, run } = progress;
  const thisWeek = currentWeek ? weeks[currentWeek - 1] : undefined;
  const lastBanked = [...weeks].reverse().find((week) => week.countedOn);
  const spare = IRON12_WEEKS - IRON12_NEEDED - missed;

  const title = status === "completed" ? "Iron 12 complete" : "Iron 12";
  const aside =
    status === "upcoming" ? "Starts soon" : status === "completed" ? `${banked} weeks` : `Week ${currentWeek} of ${IRON12_WEEKS}`;
  const bankedLine = `${banked} of ${IRON12_NEEDED} weeks banked.`;

  async function share() {
    const text =
      status === "completed"
        ? `I finished Iron 12 on PhysIQx: ${banked} weeks of hitting my training goal.`
        : `Week ${lastBanked?.index} of Iron 12 done on PhysIQx.`;
    const result = await shareText(text);
    setShareNote(result === "copied" ? "Copied to share." : result === "failed" ? "Couldn't share right now." : null);
  }

  return (
    <Card padding="md" className="flex flex-col gap-3">
      <Header title={title} aside={aside} />
      <WeekGrid weeks={weeks} />
      <p className="text-sm text-foreground-secondary">
        {status === "upcoming" && `Week 1 starts ${shortDate(run.startedOn)}. Train ${target} ${target === 1 ? "day" : "days"} a week; rest days are part of it.`}
        {status === "active" &&
          thisWeek &&
          (thisWeek.countedOn
            ? `${bankedLine} This week is in. ${spare > 0 ? `You can miss ${spare} more ${spare === 1 ? "week" : "weeks"}.` : "Every week counts from here."}`
            : `${bankedLine} This week: ${thisWeek.activeDays} / ${target} days. ${spare > 0 ? `You can miss ${spare} more ${spare === 1 ? "week" : "weeks"}.` : "No weeks to spare: this one counts."}`)}
        {status === "completed" && `${banked} weeks banked. That's the habit, built.`}
      </p>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          {(status === "completed" || (status === "active" && lastBanked)) && (
            <Button size="sm" variant="secondary" onClick={share}>
              <Share2 size={iconSize.xs} aria-hidden />
              {status === "completed" ? "Share" : `Share week ${lastBanked!.index}`}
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

  return (
    <Card padding="md" className="flex flex-col gap-3">
      <Header title="Iron 12" aside={`${IRON12_WEEKS} weeks`} />
      <p className="text-sm text-foreground-secondary">
        {ended
          ? `Last run: ${progress!.banked} of ${IRON12_NEEDED} weeks. Every run makes the next one easier. `
          : ""}
        Hit your weekly goal ({target} {target === 1 ? "day" : "days"}) in {IRON12_NEEDED} of the next {IRON12_WEEKS} weeks.
        Rest days are part of the plan, and two weeks can slip.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => joinIron12(start)}>
          {ended ? "Start again" : "Join Iron 12"}
        </Button>
        <Button size="sm" variant="ghost" onClick={dismiss}>
          Not now
        </Button>
      </div>
      <p className="text-xs text-foreground-secondary">
        {start === todayIso || start < todayIso ? "Week 1 is this week; days you've trained since Monday count." : `Week 1 starts ${shortDate(start)}.`}
      </p>
    </Card>
  );
}
