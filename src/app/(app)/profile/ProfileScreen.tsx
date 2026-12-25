"use client";

import Link from "next/link";
import { m } from "framer-motion";
import { Settings } from "lucide-react";
import { iconSize } from "@/constants/icons";
import { PageContainer } from "@/components/layout/PageContainer";
import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { CollectionShowcase } from "@/features/collection/components/CollectionShowcase";
import { LevelCard } from "@/features/collection/components/LevelCard";
import { ProfileHeaderCard } from "@/features/profile/components/ProfileHeaderCard";
import { SettingsList } from "@/features/profile/components/SettingsList";
import { useProfileView } from "@/features/profile/hooks/useProfileView";
import { buildIdentityStats, buildProgressStats } from "@/features/profile/lib/derive";
import { SETTINGS_ENTRY } from "@/features/profile/lib/settings";
import { generateArchetype } from "@/features/onboarding/lib/generateArchetype";
import { DemoBanner } from "@/features/shared/components/DemoBanner";
import { StatChipRow } from "@/features/shared/components/StatChipRow";
import { fadeInUp, staggerChildren } from "@/lib/motion";
import { useEntranceOnce } from "@/lib/useEntranceOnce";
import { useProfileStore } from "@/store/profileStore";

/** The athlete's identity and lifetime progress, derived from the ledger. */
export function ProfileScreen() {
  const { athlete, progression, stats } = useProfileView();
  const split = useProfileStore((state) => state.onboardingProfile?.activeSplit ?? null);
  const entrance = useEntranceOnce("profile");
  const { profile } = athlete.ledger;

  if (!athlete.hydrated) {
    return (
      <PageContainer aria-busy="true">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </PageContainer>
    );
  }

  const activeSplit = athlete.demo ? "upper-lower" : split;
  const archetype = profile.goal && activeSplit ? generateArchetype(profile.goal, activeSplit) : "";
  const score = athlete.score.state === "calibrating" ? null : athlete.score.score;

  return (
    <PageContainer>
      <m.div variants={staggerChildren} initial={entrance} animate="visible" className="contents">
        {athlete.demo && (
          <m.div variants={fadeInUp}>
            <DemoBanner />
          </m.div>
        )}

        <m.div variants={fadeInUp}>
          <ScreenHeader
            title="Profile"
            trailing={
              <Link
                href={SETTINGS_ENTRY.href}
                aria-label="Settings"
                className="grid size-11 place-items-center rounded-full text-foreground-secondary transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
              >
                <Settings size={iconSize.md} aria-hidden />
              </Link>
            }
          />
        </m.div>

        <m.div variants={fadeInUp} className="flex flex-col gap-4">
          <ProfileHeaderCard
            name={profile.displayName ?? "Athlete"}
            archetype={archetype}
            level={progression.level.level}
            score={score}
          />
          <StatChipRow
            stats={buildIdentityStats({
              goal: profile.goal,
              split: activeSplit,
              trainingDaysPerWeek: profile.trainingDaysPerWeek,
            })}
          />
          <StatChipRow stats={buildProgressStats(stats, athlete.streak)} />
        </m.div>

        <m.div variants={fadeInUp} data-tour="profile-level">
          <LevelCard level={progression.level} />
        </m.div>

        <m.div variants={fadeInUp}>
          <CollectionShowcase progression={progression} usePins={!athlete.demo} />
        </m.div>

        <m.div variants={fadeInUp}>
          <SettingsList items={[SETTINGS_ENTRY]} label="Settings" />
        </m.div>
      </m.div>
    </PageContainer>
  );
}
