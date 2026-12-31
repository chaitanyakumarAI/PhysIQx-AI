import Link from "next/link";
import { AlertTriangle, ArrowRight, ChevronRight, Info, Lightbulb, Trophy, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";
import { cn } from "@/lib/utils";
import type { CoachRecommendation, CoachTone } from "@/lib/coachEngine";
import { coachTopic } from "../lib/coachTopic";

const toneMeta: Record<CoachTone, { icon: LucideIcon; tile: string; label: string }> = {
  celebrate: { icon: Trophy, tile: "bg-brand/15 text-brand", label: "text-brand" },
  suggest: { icon: Lightbulb, tile: "bg-brand/15 text-brand", label: "text-brand" },
  caution: { icon: AlertTriangle, tile: "bg-warning/15 text-warning", label: "text-warning" },
  info: { icon: Info, tile: "bg-white/[0.06] text-foreground-secondary", label: "text-foreground-secondary" },
};

function ToneTile({ tone }: { tone: CoachTone }) {
  const { icon: Icon, tile } = toneMeta[tone];
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tile)}>
      <Icon size={iconSize.sm} aria-hidden />
    </span>
  );
}

function TopicLabel({ recommendation }: { recommendation: CoachRecommendation }) {
  return (
    <p className={cn("text-[11px] font-semibold uppercase tracking-[0.14em]", toneMeta[recommendation.tone].label)}>
      {coachTopic(recommendation.id)}
    </p>
  );
}

export interface CoachCardProps {
  recommendation: CoachRecommendation;
  className?: string;
}

/** The lead tip: one situation, one specific action. */
export function CoachCard({ recommendation, className }: CoachCardProps) {
  return (
    <Card padding="md" className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-start gap-3">
        <ToneTile tone={recommendation.tone} />
        <div className="min-w-0 flex-1">
          <TopicLabel recommendation={recommendation} />
          <h3 className="mt-0.5 font-semibold leading-snug">{recommendation.title}</h3>
          <p className="mt-1 text-sm text-foreground-secondary">{recommendation.body}</p>
        </div>
      </div>
      {recommendation.action && (
        <Button asChild variant="secondary" size="sm" className="self-start">
          <Link href={recommendation.action.href}>
            {recommendation.action.label}
            <ArrowRight size={iconSize.xs} aria-hidden />
          </Link>
        </Button>
      )}
    </Card>
  );
}

export interface CoachListProps {
  recommendations: CoachRecommendation[];
  className?: string;
}

/** Secondary tips: one row each, the whole row is the action. */
export function CoachList({ recommendations, className }: CoachListProps) {
  if (recommendations.length === 0) return null;
  return (
    <Card padding="none" className={cn("divide-y divide-white/[0.06]", className)}>
      {recommendations.map((recommendation) => {
        const content = (
          <>
            <ToneTile tone={recommendation.tone} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <TopicLabel recommendation={recommendation} />
              <span className="text-sm font-semibold leading-snug">{recommendation.title}</span>
              <span className="text-xs leading-relaxed text-foreground-secondary">{recommendation.body}</span>
              {recommendation.action && (
                <span className="mt-1 text-xs font-semibold text-brand">{recommendation.action.label}</span>
              )}
            </span>
          </>
        );
        return recommendation.action ? (
          <Link
            key={recommendation.id}
            href={recommendation.action.href}
            className="flex items-start gap-3 px-4 py-4 transition-colors first:rounded-t-card last:rounded-b-card hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/60"
          >
            {content}
            <ChevronRight size={iconSize.xs} className="mt-3 shrink-0 text-foreground-muted" aria-hidden />
          </Link>
        ) : (
          <div key={recommendation.id} className="flex items-start gap-3 px-4 py-4">
            {content}
          </div>
        );
      })}
    </Card>
  );
}
