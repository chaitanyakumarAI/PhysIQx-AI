"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock, Dumbbell, Layers, Share2, Trophy, TrendingDown, TrendingUp } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { iconSize } from "@/constants/icons";
import { mockExercises } from "@/data/exercises";
import { parseLocalIso } from "@/lib/dates";
import { useLedger, useStoresHydrated, useTodayIso } from "@/features/shared/hooks/useAthlete";
import { buildMonthRecap, formatMinutes, formatSpan, formatVolume, monthName, type MonthKey } from "../lib/buildRecap";
import { shareRecapImage } from "../lib/shareImage";

function signed(value: number, text: string): string {
  return `${value > 0 ? "+" : value < 0 ? "−" : "±"}${text}`;
}

/** The month in numbers: totals, records, highlights, and a share image. */
export function RecapScreen({ month }: { month: MonthKey }) {
  const hydrated = useStoresHydrated();
  const { ledger } = useLedger();
  const today = useTodayIso();
  const [sharing, setSharing] = useState<"idle" | "busy" | "downloaded" | "failed">("idle");
  const recap = useMemo(
    () => buildMonthRecap(month, { sessions: ledger.sessions, cardio: ledger.cardio, catalog: mockExercises, todayIso: today }),
    [month, ledger, today],
  );
  const future = `${month}-01` > today;

  async function share() {
    setSharing("busy");
    try {
      const result = await shareRecapImage(recap);
      setSharing(result === "downloaded" ? "downloaded" : "idle");
    } catch {
      setSharing("failed");
    }
  }

  const header = (
    <div className="flex items-center gap-3 pt-4">
      <Link
        href="/home"
        aria-label="Back to Home"
        className="grid size-10 place-items-center rounded-full text-foreground-secondary transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
      >
        <ArrowLeft size={iconSize.sm} aria-hidden />
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold">Your {monthName(month)}</h1>
        {!future && (
          <p className="text-xs text-foreground-secondary">
            {recap.complete ? "The whole month" : `${formatSpan(recap)} · so far`}
          </p>
        )}
      </div>
    </div>
  );

  if (!hydrated) {
    return (
      <PageContainer aria-busy="true">
        {header}
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-28 w-full" />
      </PageContainer>
    );
  }

  if (future || recap.sessions === 0) {
    return (
      <PageContainer>
        {header}
        <Card padding="lg" className="flex flex-col gap-2">
          <p className="font-semibold">Nothing logged in {recap.name} yet.</p>
          <p className="text-sm text-foreground-secondary">Finish a workout and it shows up here.</p>
        </Card>
      </PageContainer>
    );
  }

  const change = recap.vsLastMonth;
  const previousName = monthName(
    (Number(month.slice(5)) === 1 ? `${Number(month.slice(0, 4)) - 1}-12` : `${month.slice(0, 4)}-${String(Number(month.slice(5)) - 1).padStart(2, "0")}`) as MonthKey,
  );

  return (
    <PageContainer>
      {header}

      <Card padding="lg" className="flex flex-col gap-1 border-brand/25 bg-gradient-to-br from-brand/15 via-transparent to-transparent">
        <span className="font-display text-6xl font-bold leading-none text-brand">{recap.trainingDays}</span>
        <span className="text-base font-semibold">{recap.trainingDays === 1 ? "training day" : "training days"}</span>
        {change && (
          <span className="mt-2 inline-flex items-center gap-1.5 text-sm text-foreground-secondary">
            {change.sessions >= 0 ? (
              <TrendingUp size={iconSize.xs} className="text-brand" aria-hidden />
            ) : (
              <TrendingDown size={iconSize.xs} className="text-warning" aria-hidden />
            )}
            {signed(change.sessions, `${Math.abs(change.sessions)} ${Math.abs(change.sessions) === 1 ? "workout" : "workouts"}`)},{" "}
            {signed(change.volumeKg, formatVolume(Math.abs(change.volumeKg)))} vs the same days of {previousName}
          </span>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <StatTile icon={Dumbbell} value={String(recap.sessions)} label={recap.sessions === 1 ? "Workout" : "Workouts"} />
        <StatTile icon={Layers} value={formatVolume(recap.volumeKg)} label="Lifted" />
        <StatTile icon={CalendarDays} value={String(recap.sets)} label="Sets" tone="info" />
        <StatTile icon={Clock} value={formatMinutes(recap.minutes)} label="Trained" tone="info" />
      </div>

      {recap.records.length > 0 && (
        <Section title="New records">
          <Card padding="none" className="divide-y divide-border/60">
            {recap.records.map((record) => (
              <div key={record.exerciseId} className="flex items-center gap-3 px-4 py-3">
                <Trophy size={iconSize.sm} className="shrink-0 text-warning" aria-hidden />
                <span className="flex-1">
                  <span className="block font-semibold">{record.exerciseName}</span>
                  <span className="text-sm text-foreground-secondary">
                    {record.weightKg} kg × {record.reps}
                  </span>
                </span>
                <span className="text-sm font-semibold text-brand">+{record.gainKg} kg e1RM</span>
              </div>
            ))}
          </Card>
        </Section>
      )}

      <Section title="Highlights">
        <Card padding="none" className="divide-y divide-border/60">
          {recap.topMuscle && (
            <Highlight label="Most-trained muscle" value={recap.topMuscle.label} detail={`${recap.topMuscle.sessions} workouts`} />
          )}
          {recap.favouriteLift && (
            <Highlight
              label="Most-logged lift"
              value={recap.favouriteLift.exerciseName}
              detail={`${recap.favouriteLift.sessions} workouts`}
            />
          )}
          {recap.bestWeek && (
            <Highlight
              label="Best week"
              value={`${recap.bestWeek.days} ${recap.bestWeek.days === 1 ? "day" : "days"}`}
              detail={`from ${parseLocalIso(recap.bestWeek.from).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
            />
          )}
        </Card>
      </Section>

      <div className="flex flex-col gap-2 pb-4">
        <Button size="lg" fullWidth onClick={share} disabled={sharing === "busy"}>
          <Share2 size={iconSize.sm} aria-hidden />
          {sharing === "busy" ? "Preparing…" : "Share my month"}
        </Button>
        <p role="status" className="min-h-5 text-center text-sm text-foreground-secondary">
          {sharing === "downloaded" && "Saved as an image. Post it from your photos."}
          {sharing === "failed" && "Couldn't make the image. Try again."}
        </p>
      </div>
    </PageContainer>
  );
}

function Highlight({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-sm text-foreground-secondary">{label}</span>
      <span className="text-right">
        <span className="block font-semibold">{value}</span>
        <span className="text-xs text-foreground-secondary">{detail}</span>
      </span>
    </div>
  );
}
