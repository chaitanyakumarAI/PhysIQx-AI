import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { UserAvatar } from "@/features/shared/components/UserAvatar";

/** Average glyph width of the display font, in em (a little generous). */
const DISPLAY_GLYPH_EM = 0.7;

/**
 * Name size: up to 24 px, down to 16 px, so the longest word fits the space
 * beside the avatar on one line at any screen width or text size.
 */
function nameFontSize(name: string): string {
  const longestWord = Math.max(1, ...name.split(/\s+/).map((word) => word.length));
  return `clamp(1rem, calc(100cqi / ${(longestWord * DISPLAY_GLYPH_EM).toFixed(2)}), 1.5rem)`;
}

export interface ProfileHeaderCardProps {
  name: string;
  archetype: string;
  level: number;
  /** null while the score is calibrating. */
  score: number | null;
  className?: string;
}

export function ProfileHeaderCard({
  name,
  archetype,
  level,
  score,
  className,
}: ProfileHeaderCardProps) {
  return (
    <Card variant="accent" padding="lg" className={className}>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <UserAvatar name={name} size="xl" className="size-18 min-[400px]:size-24" />
          <span
            aria-label={`Level ${level}`}
            className="absolute -bottom-1 -right-1 rounded-full border-2 border-surface bg-foreground px-2 py-0.5 text-xs font-bold text-zinc-950"
          >
            L{level}
          </span>
        </div>
        <div className="min-w-0 flex-1 [container-type:inline-size]">
          {/* Sized to fit (see nameFontSize); a single very long word still wraps. */}
          <h2
            className="font-display font-bold leading-tight [overflow-wrap:anywhere]"
            style={{ fontSize: nameFontSize(name) }}
          >
            {name}
          </h2>
          {archetype && <p className="mt-1 text-sm text-foreground-secondary">{archetype}</p>}
          <Badge tone="brand" className="mt-2">
            {score === null ? "Score calibrating" : `${score} PhysIQ Score`}
          </Badge>
        </div>
      </div>
    </Card>
  );
}
