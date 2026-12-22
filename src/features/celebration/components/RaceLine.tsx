import { Ghost } from "lucide-react";
import { iconSize } from "@/constants/icons";
import { cn } from "@/lib/utils";

/** The ghost race result under the workout stats. */
export function RaceLine({ text, className }: { text: string; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center justify-center gap-1.5 text-center text-sm font-semibold text-foreground-secondary",
        className,
      )}
    >
      <Ghost size={iconSize.xs} aria-hidden />
      {text}
    </p>
  );
}
