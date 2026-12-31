"use client";

import { useMemo } from "react";
import {
  Check,
  Clock,
  Dumbbell,
  Gauge,
  HeartPulse,
  Layers,
  Scale,
  Sparkles,
  Timer,
  Trophy,
  Weight,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { iconSize } from "@/constants/icons";
import { daysBetweenIso } from "@/lib/dates";
import { StampSeal } from "@/features/collection/components/StampSeal";
import { QUEST_XP, SWEEP_XP, weeklyQuests, type Quest, type QuestId } from "@/lib/gamification/quests";
import { STAMP_XP, monthlyStamps, type MonthStamp } from "@/lib/gamification/stamps";
import { cn } from "@/lib/utils";
import type { Ledger } from "@/types/ledger";

interface WeeklyQuestsCardProps {
  ledger: Ledger;
  todayIso: string;
}

const QUEST_ICON: Record<QuestId, LucideIcon> = {
  volume: Weight,
  sets: Layers,
  "long-session": Timer,
  record: Trophy,
  cardio: HeartPulse,
  "weigh-ins": Scale,
  rpe: Gauge,
  "starter-workout": Dumbbell,
  "starter-sets": Layers,
  "starter-weigh-in": Scale,
};

const formatAmount = (value: number) => value.toLocaleString("en-US");

function QuestRow({ quest }: { quest: Quest }) {
  const done = quest.doneOn !== null;
  const Icon = done ? Check : QUEST_ICON[quest.id];
  const amount = `${formatAmount(Math.min(quest.progress, quest.target))} / ${formatAmount(quest.target)}${quest.unit ? ` ${quest.unit}` : ""}`;
  return (
    <li className="flex items-center gap-3">
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl",
          done ? "bg-brand text-background" : "bg-white/[0.05] text-foreground-secondary",
        )}
      >
        <Icon size={iconSize.sm} strokeWidth={done ? 2.75 : 2} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn("text-sm font-semibold leading-tight", done && "text-brand")}>{quest.title}</span>
          <span
            className={cn(
              "shrink-0 text-xs font-semibold tabular-nums",
              done ? "text-brand" : "text-foreground-muted",
            )}
          >
            +{QUEST_XP} XP
          </span>
        </div>
        {done ? (
          <span className="text-xs text-foreground-secondary">Done · {amount}</span>
        ) : (
          <div className="flex items-center gap-2.5">
            <ProgressBar
              value={quest.progress}
              max={quest.target}
              size="md"
              className="flex-1"
              aria-label={`${quest.title}: ${amount}`}
            />
            <span className="shrink-0 text-xs tabular-nums text-foreground-secondary">{amount}</span>
          </div>
        )}
      </div>
    </li>
  );
}

/** This month's stamp: quests done this month toward it, one cell each. */
function StampProgress({ stamp }: { stamp: MonthStamp }) {
  const earned = stamp.status === "earned";
  const month = stamp.label.split(" ")[0];
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-white/[0.03] p-3">
      <StampSeal stamp={stamp} size={56} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight">{month} stamp</p>
            <p className="text-xs text-foreground-secondary">{stamp.theme.name}</p>
          </div>
          <span className={cn("shrink-0 text-xs font-semibold tabular-nums", earned ? "text-brand" : "text-foreground-secondary")}>
            {earned ? `+${STAMP_XP} XP` : `${stamp.progress} / ${stamp.target}`}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={stamp.target}
          aria-valuenow={stamp.progress}
          aria-label={`${stamp.label} stamp: ${stamp.progress} of ${stamp.target} quests this month`}
          className="flex gap-1"
        >
          {Array.from({ length: stamp.target }, (_, index) => (
            <span
              key={index}
              className={cn("h-1.5 flex-1 rounded-full", index < stamp.progress ? "bg-brand" : "bg-foreground/10")}
            />
          ))}
        </div>
        <p className="text-[11px] text-foreground-secondary">
          {earned ? "Earned. It's in your collection." : `${stamp.target} quests this month · +${STAMP_XP} XP`}
        </p>
      </div>
    </div>
  );
}

/** This week's three quests (lib/gamification/quests), with progress. */
export function WeeklyQuestsCard({ ledger, todayIso }: WeeklyQuestsCardProps) {
  const week = useMemo(() => weeklyQuests(ledger, todayIso, todayIso), [ledger, todayIso]);
  // Today counts, as everywhere else in the app ("4 days to go" on Thursday).
  const daysLeft = daysBetweenIso(todayIso, week.weekEnd) + 1;
  const stamp = useMemo(() => monthlyStamps(ledger, todayIso).at(-1) ?? null, [ledger, todayIso]);
  const doneCount = week.quests.filter((quest) => quest.doneOn !== null).length;
  const xpLeft = (week.quests.length - doneCount) * QUEST_XP + (week.sweptOn ? 0 : SWEEP_XP);

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold leading-tight">This week&apos;s quests</h3>
          <p className="mt-0.5 text-xs text-foreground-secondary">
            {week.sweptOn ? "All three done. Clean sweep." : `${doneCount} of ${week.quests.length} done · ${xpLeft} XP to go`}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-foreground-secondary">
          <Clock size={12} aria-hidden />
          {daysLeft <= 1 ? "Last day" : `${daysLeft} days left`}
        </span>
      </div>

      <ul className="flex flex-col gap-3.5">
        {week.quests.map((quest) => (
          <QuestRow key={quest.id} quest={quest} />
        ))}
      </ul>

      <div
        className={cn(
          "flex items-center gap-2.5 rounded-xl border px-3 py-2.5",
          week.sweptOn ? "border-brand/30 bg-brand/10" : "border-white/[0.06]",
        )}
      >
        <Sparkles size={iconSize.xs} className={week.sweptOn ? "text-brand" : "text-foreground-muted"} aria-hidden />
        <span className={cn("flex-1 text-xs font-medium", week.sweptOn ? "text-brand" : "text-foreground-secondary")}>
          {week.sweptOn ? "Clean sweep earned" : "Clean sweep bonus"}
        </span>
        <span className="flex items-center gap-1" aria-hidden>
          {week.quests.map((quest) => (
            <span
              key={quest.id}
              className={cn("size-1.5 rounded-full", quest.doneOn ? "bg-brand" : "bg-foreground/15")}
            />
          ))}
        </span>
        <span className={cn("text-xs font-bold tabular-nums", week.sweptOn ? "text-brand" : "text-foreground-secondary")}>
          +{SWEEP_XP} XP
        </span>
      </div>

      {stamp && <StampProgress stamp={stamp} />}
    </Card>
  );
}
