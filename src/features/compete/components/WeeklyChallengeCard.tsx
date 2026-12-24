import Link from "next/link";
import { ChevronRight, Trophy, Zap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { iconSize } from "@/constants/icons";
import type { Challenge, ChallengeParticipation } from "@/types/challenge";
import { daysLeftLabel } from "../lib/weeklyChallenge";

export interface WeeklyChallengeCardProps {
  challenge: Challenge;
  participation: ChallengeParticipation;
  /** Days left this week, from the athlete's calendar. */
  daysLeft: number;
  /**
   * The crowd size and the top-10% reward are sample-data fixtures: show
   * them only there. Real athletes see a personal weekly target.
   */
  showCommunity?: boolean;
  className?: string;
}

export function WeeklyChallengeCard({
  challenge,
  participation,
  daysLeft,
  showCommunity = false,
  className,
}: WeeklyChallengeCardProps) {
  return (
    <Card variant="accent" padding="lg" className={className}>
      <div className="flex items-center justify-between gap-4">
        <Badge tone="brand">
          <Zap size={iconSize.xs} aria-hidden />
          Weekly Challenge
        </Badge>
        <span className="text-sm text-foreground-secondary">
          {daysLeftLabel(daysLeft)}
        </span>
      </div>

      <h2 className="mt-3 font-display text-2xl font-bold">{challenge.name}</h2>
      <p className="mt-1 text-sm text-foreground-secondary">
        {challenge.description}
        {showCommunity && <> · {challenge.participantCount.toLocaleString()} athletes</>}
      </p>

      <div className="mt-4 flex items-center justify-between text-sm font-semibold">
        <span>
          {participation.progress.toLocaleString()} / {challenge.target.toLocaleString()}{" "}
          {challenge.unit}
        </span>
        <span className="text-brand">{participation.percent}%</span>
      </div>
      <ProgressBar
        value={participation.percent}
        className="mt-2"
        aria-label={`Challenge progress ${participation.percent}%`}
      />

      {showCommunity && (
        <div className="mt-4 flex items-center justify-between rounded-field bg-foreground/5 px-3 py-2 text-sm">
          {/* Legendary rewards wear the sanctioned violet tint, not amber —
              warm colors are reserved for warnings (color-grammar rule). */}
          <span className="flex items-center gap-2 text-foreground-secondary">
            <Trophy size={iconSize.xs} aria-hidden className="text-legendary" />
            {challenge.reward.tierLabel}
          </span>
          <span className="font-semibold text-legendary">{challenge.reward.badgeName}</span>
        </div>
      )}

      <Link
        href={`/compete/challenges/${challenge.id}`}
        className="mt-3 flex items-center justify-between pt-1 text-xs font-semibold text-brand transition-colors hover:text-brand/80"
      >
        <span>{showCommunity ? "View challenge standings & rules" : "How it counts"}</span>
        <ChevronRight size={14} />
      </Link>
    </Card>
  );
}
