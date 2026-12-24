import Image from "next/image";
import { Shield } from "lucide-react";
import { IRON12_ART } from "@/lib/gamification/iron12";
import { cn } from "@/lib/utils";

/** The Iron 12 finisher's badge: Gemini art once it lands, a shield until then. Greyed until earned. */
export function Iron12Badge({ earned, size = 56 }: { earned: boolean; size?: number }) {
  return (
    <span
      className={cn("relative inline-grid shrink-0 place-items-center", !earned && "opacity-40 grayscale")}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {IRON12_ART ? (
        <Image src={IRON12_ART} alt="" fill sizes={`${size}px`} className="object-contain" />
      ) : (
        <span className="grid size-full place-items-center rounded-full border-2 border-brand/60 bg-brand/10 text-brand">
          <Shield size={size * 0.45} />
        </span>
      )}
    </span>
  );
}
