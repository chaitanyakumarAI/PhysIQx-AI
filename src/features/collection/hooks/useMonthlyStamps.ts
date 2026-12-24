"use client";

import { useMemo } from "react";
import { useLedger, useTodayIso } from "@/features/shared/hooks/useAthlete";
import { finishedIron12, latestIron12, type Iron12Progress } from "@/lib/gamification/iron12";
import { monthlyStamps, type MonthStamp } from "@/lib/gamification/stamps";

/** Every monthly stamp since launch, newest first, from the (local or demo) ledger. */
export function useMonthlyStamps(): MonthStamp[] {
  const { ledger } = useLedger();
  const today = useTodayIso();
  return useMemo(() => monthlyStamps(ledger, today).reverse(), [ledger, today]);
}

/** Iron 12 for the collection: how many runs were finished, and the latest run. */
export function useIron12Record(): { finished: number; latest: Iron12Progress | null } {
  const { ledger } = useLedger();
  const today = useTodayIso();
  return useMemo(
    () => ({ finished: finishedIron12(ledger, today).length, latest: latestIron12(ledger, today) }),
    [ledger, today],
  );
}
