import Image from "next/image";
import type { MonthStamp } from "@/lib/gamification/stamps";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<MonthStamp["status"], string> = {
  earned: "",
  "in-progress": "opacity-85 grayscale-[30%]",
  sealed: "opacity-35 grayscale",
};

/**
 * A monthly stamp: its Gemini art once it lands, a lettered seal until then.
 * Earned stamps show in full colour; the current month is muted until earned;
 * a missed month stays greyed out.
 */
export function StampSeal({ stamp, size = 56 }: { stamp: MonthStamp; size?: number }) {
  const { art } = stamp.theme;
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", STATUS_STYLE[stamp.status])}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {art ? (
        <Image src={art} alt="" fill sizes={`${size}px`} className="object-contain" />
      ) : (
        <span
          className={cn(
            "grid size-full place-items-center rounded-full border-2 border-dashed font-display font-bold uppercase",
            stamp.status === "earned" ? "border-brand bg-brand/15 text-brand" : "border-white/25 text-foreground-secondary",
          )}
          style={{ fontSize: size * 0.26 }}
        >
          {stamp.short}
        </span>
      )}
    </span>
  );
}
