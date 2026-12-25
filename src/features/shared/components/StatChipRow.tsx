import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

export interface StatEntry {
  label: string;
  value: string;
  href?: string;
}

export interface StatChipRowProps {
  stats: StatEntry[];
  /** Explicit, not derived from stats.length — the two current consumers
   *  need 3 and 2 respectively; an inline dynamic grid-template was tried
   *  and reverted in favor of this simpler, typed prop. */
  columns?: 2 | 3;
  className?: string;
}

/**
 * Row of label/value stat cards. Promoted from Profile once Onboarding's
 * DNA Result step needed the same pattern at a different column count —
 * same promotion rule as AIInsightCard.
 */
export function StatChipRow({ stats, columns = 3, className }: StatChipRowProps) {
  return (
    <div
      className={cn(
        "grid gap-3",
        columns === 2 ? "grid-cols-2" : "grid-cols-3",
        className,
      )}
    >
      {stats.map((stat) => {
        const content = (
          <Card
            padding="sm"
            className={cn(
              "flex h-full flex-col items-center justify-center gap-1 px-2 text-center transition-all",
              stat.href && "hover:border-brand/40 hover:bg-surface-elevated cursor-pointer"
            )}
          >
            {/* A break point after "/" so "Upper/Lower" wraps instead of overflowing. */}
            <span className="font-display text-base font-bold leading-tight text-foreground [overflow-wrap:anywhere] min-[400px]:text-lg">
              {stat.value.replaceAll("/", "/\u200B")}
            </span>
            <span className="whitespace-nowrap text-[0.6875rem] uppercase tracking-[0.08em] text-foreground-secondary">
              {stat.label}
            </span>
          </Card>
        );

        if (stat.href) {
          return (
            <Link key={stat.label} href={stat.href} className="block h-full focus-visible:outline-none">
              {content}
            </Link>
          );
        }

        return (
          <div key={stat.label} className="h-full">
            {content}
          </div>
        );
      })}
    </div>
  );
}
