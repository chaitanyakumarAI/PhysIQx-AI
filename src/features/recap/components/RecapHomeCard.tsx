"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronRight } from "lucide-react";
import { iconSize } from "@/constants/icons";
import { mockExercises } from "@/data/exercises";
import type { Ledger } from "@/types/ledger";
import { buildMonthRecap, formatVolume, recapMonthFor } from "../lib/buildRecap";

/**
 * Home's entry to the monthly recap: from the 20th ("so far") through the
 * 7th of the next month, and only when that month has a workout in it.
 */
export function RecapHomeCard({ ledger, todayIso }: { ledger: Ledger; todayIso: string }) {
  const recap = useMemo(() => {
    const month = recapMonthFor(todayIso);
    return month
      ? buildMonthRecap(month, { sessions: ledger.sessions, cardio: ledger.cardio, catalog: mockExercises, todayIso })
      : null;
  }, [ledger, todayIso]);
  if (!recap || recap.sessions === 0) return null;

  return (
    <Link
      href={`/recap/${recap.month}`}
      className="flex items-center gap-4 rounded-card border border-brand/25 bg-gradient-to-r from-brand/15 to-transparent p-4 transition-colors hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
        <CalendarCheck size={iconSize.sm} aria-hidden />
      </span>
      <span className="flex flex-1 flex-col">
        <span className="font-display text-base font-bold">
          Your {recap.name}{recap.complete ? "" : " so far"}
        </span>
        <span className="text-sm text-foreground-secondary">
          {recap.trainingDays} {recap.trainingDays === 1 ? "day" : "days"} · {formatVolume(recap.volumeKg)} lifted
          {recap.records.length > 0 ? ` · ${recap.records.length} ${recap.records.length === 1 ? "record" : "records"}` : ""}
        </span>
      </span>
      <ChevronRight size={iconSize.sm} className="text-foreground-secondary" aria-hidden />
    </Link>
  );
}
