import type { Ledger } from "@/types/ledger";
import { questHistory } from "./quests";

/**
 * Monthly stamps (docs/FRIENDS_RECAP_PLAN.md, item 5): every calendar month
 * has a themed stamp, earned by completing STAMP_TARGET weekly quests whose
 * done date falls in that month. Derived from the ledger like the quests
 * themselves, so every device agrees. A month that ends short stays sealed
 * for good: that is what makes a stamp limited. Rule-based; no model.
 */

export const STAMP_TARGET = 8;
export const STAMP_XP = 150;
/** Stamps start with the month they shipped in. */
export const STAMPS_FIRST_MONTH = "2026-12";

export interface StampTheme {
  name: string;
  /** Path under public/, or null for a lettered seal (every month has art now). */
  art: string | null;
}

/** One theme per calendar month (1–12); the same theme comes back each year. */
export const STAMP_THEMES: Record<number, StampTheme> = {
  1: { name: "Fresh Start", art: "/stamps/01.webp" },
  2: { name: "Strong Heart", art: "/stamps/02.webp" },
  3: { name: "Holi Colours", art: "/stamps/03.webp" },
  4: { name: "Spring Bloom", art: "/stamps/04.webp" },
  5: { name: "Summer Heat", art: "/stamps/05.webp" },
  6: { name: "Monsoon", art: "/stamps/06.webp" },
  7: { name: "Rain Run", art: "/stamps/07.webp" },
  8: { name: "Kite Flight", art: "/stamps/08.webp" },
  9: { name: "Harvest Moon", art: "/stamps/09.webp" },
  10: { name: "Dandiya Nights", art: "/stamps/10.webp" },
  11: { name: "Diwali Lights", art: "/stamps/11.webp" },
  12: { name: "Winter Iron", art: "/stamps/12.webp" },
};

export type StampStatus = "earned" | "in-progress" | "sealed";

export interface MonthStamp {
  /** "2026-12" */
  month: string;
  /** "December 2026" */
  label: string;
  /** "Dec" — for the lettered seal. */
  short: string;
  theme: StampTheme;
  progress: number;
  target: number;
  earnedOn: string | null;
  status: StampStatus;
}

function nextMonth(month: string): string {
  const [year, value] = month.split("-").map(Number) as [number, number];
  return value === 12 ? `${year + 1}-01` : `${year}-${String(value + 1).padStart(2, "0")}`;
}

function monthNames(month: string): { label: string; short: string } {
  const [year, value] = month.split("-").map(Number) as [number, number];
  const date = new Date(year, value - 1, 1);
  return {
    label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    short: date.toLocaleDateString("en-US", { month: "short" }),
  };
}

/** Every month from launch to today's, oldest first; today's is in progress until earned. */
export function monthlyStamps(ledger: Ledger, todayIso: string): MonthStamp[] {
  const currentMonth = todayIso.slice(0, 7);
  if (currentMonth < STAMPS_FIRST_MONTH) return [];

  const doneByMonth = new Map<string, string[]>();
  for (const week of questHistory(ledger, todayIso)) {
    for (const quest of week.quests) {
      if (!quest.doneOn) continue;
      const month = quest.doneOn.slice(0, 7);
      doneByMonth.set(month, [...(doneByMonth.get(month) ?? []), quest.doneOn]);
    }
  }

  const stamps: MonthStamp[] = [];
  for (let month = STAMPS_FIRST_MONTH; month <= currentMonth; month = nextMonth(month)) {
    const done = (doneByMonth.get(month) ?? []).sort();
    const earnedOn = done.length >= STAMP_TARGET ? done[STAMP_TARGET - 1]! : null;
    stamps.push({
      month,
      ...monthNames(month),
      theme: STAMP_THEMES[Number(month.slice(5))]!,
      progress: Math.min(STAMP_TARGET, done.length),
      target: STAMP_TARGET,
      earnedOn,
      status: earnedOn ? "earned" : month === currentMonth ? "in-progress" : "sealed",
    });
  }
  return stamps;
}

/** Stamp XP as dated events: STAMP_XP the day the month's eighth quest is done. */
export function stampXpEvents(ledger: Ledger, todayIso: string): { date: string; amount: number }[] {
  return monthlyStamps(ledger, todayIso).flatMap((stamp) =>
    stamp.earnedOn ? [{ date: stamp.earnedOn, amount: STAMP_XP }] : [],
  );
}
