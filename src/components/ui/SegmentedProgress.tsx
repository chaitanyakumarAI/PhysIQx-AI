import { cn } from "@/lib/utils";

export interface SegmentedProgressProps {
  value: number;
  /** Number of cells; counts above this many fall back to one cell per unit up to 14. */
  total: number;
  /** Accessible description, e.g. "2 of 4 training days". */
  label: string;
  className?: string;
}

/**
 * Progress for small whole-number goals (days in a week, quest steps):
 * one cell per unit, so "3 of 4" can be counted at a glance.
 */
export function SegmentedProgress({ value, total, label, className }: SegmentedProgressProps) {
  const cells = Math.max(1, Math.min(14, Math.round(total)));
  const filled = Math.max(0, Math.min(cells, Math.round(value)));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={cells}
      aria-valuenow={filled}
      className={cn("flex gap-1", className)}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span
          key={i}
          className={cn("h-1.5 flex-1 rounded-full", i < filled ? "bg-brand" : "bg-white/[0.08]")}
        />
      ))}
    </div>
  );
}
