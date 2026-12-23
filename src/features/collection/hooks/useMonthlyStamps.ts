"use client";

import { useMemo } from "react";
import { useLedger, useTodayIso } from "@/features/shared/hooks/useAthlete";
import { monthlyStamps, type MonthStamp } from "@/lib/gamification/stamps";

/** Every monthly stamp since launch, newest first, from the (local or demo) ledger. */
export function useMonthlyStamps(): MonthStamp[] {
  const { ledger } = useLedger();
  const today = useTodayIso();
  return useMemo(() => monthlyStamps(ledger, today).reverse(), [ledger, today]);
}
