"use client";

import { useMemo, useState } from "react";
import { m } from "framer-motion";
import { PageContainer } from "@/components/layout/PageContainer";
import { Section } from "@/components/layout/Section";
import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import {
  FilterChipRow,
  type FilterChipOption,
} from "@/components/ui/FilterChipRow";
import { fadeInUp, staggerChildren } from "@/lib/motion";
import { useSyncState } from "@/lib/sync/pullClient";
import { useEntranceOnce } from "@/lib/useEntranceOnce";
import { ActivityFeedItem } from "@/features/compete/components/ActivityFeedItem";
import { ChallengeModal } from "@/features/compete/components/ChallengeModal";
import { ClimbingCard } from "@/features/compete/components/ClimbingCard";
import { LeaderboardRow } from "@/features/compete/components/LeaderboardRow";
import { WeeklyChallengeCard } from "@/features/compete/components/WeeklyChallengeCard";
import { CircleFeed } from "@/features/friends/components/CircleFeed";
import { CircleSection } from "@/features/friends/components/CircleSection";
import { CircleSignInCard } from "@/features/friends/components/CircleSignInCard";
import { FriendsInboxCard } from "@/features/friends/components/FriendsInboxCard";
import { weeklyVolumeProgress } from "@/features/compete/lib/weeklyChallenge";
import { useLedger, useTodayIso } from "@/features/shared/hooks/useAthlete";
import type { CompeteData } from "@/features/compete/types";
import type { LeaderboardEntry } from "@/types/leaderboard";
import {
  leaderboardScopeLabels,
  type LeaderboardScope,
} from "@/types/leaderboard";

export type CompeteScreenProps = CompeteData;

const scopeOptions: FilterChipOption[] = (
  Object.entries(leaderboardScopeLabels) as [LeaderboardScope, string][]
).map(([id, label]) => ({ id, label }));

/**
 * Pure composition + scope-tab state: every visual/state decision (movement
 * badges, "you" highlight, activity icons) already lives in the Compete
 * feature components. This file only arranges them, holds the selected
 * leaderboard scope, and orchestrates entrance motion.
 */
export function CompeteScreen({
  challenge,
  currentUserId,
  signedIn: signedInOnServer,
  scopes,
  activity,
}: CompeteScreenProps) {
  const [scope, setScope] = useState<LeaderboardScope>("weekly");
  // The device knows it's signed in even when the server couldn't reach Supabase.
  const { account } = useSyncState();
  const signedIn = signedInOnServer || account !== null;
  const [challengeTarget, setChallengeTarget] =
    useState<LeaderboardEntry | null>(null);
  const entries = scopes[scope];
  // The challenge counts this week's lifting from the device's own log (the
  // sample athlete's in sample-data mode), so guests, the signed-in and the
  // offline all see the same true number.
  const { ledger, demo } = useLedger();
  const today = useTodayIso();
  const week = useMemo(
    () => weeklyVolumeProgress(ledger.sessions, today, challenge.target),
    [ledger.sessions, today, challenge.target],
  );
  const participation = {
    challengeId: challenge.id,
    progress: week.progress,
    percent: week.percent,
  };

  return (
    <>
      <PageContainer>
        {/* display:contents keeps PageContainer's flex/gap acting directly on
            these items — this node exists only to orchestrate the stagger. */}
        <m.div
          variants={staggerChildren}
          initial={useEntranceOnce("compete")}
          animate="visible"
          className="contents"
        >
          <m.div variants={fadeInUp}>
            <ScreenHeader title="Compete" subtitle="Climb with your circle." />
          </m.div>

          {signedIn && (
            <m.div variants={fadeInUp}>
              <FriendsInboxCard />
            </m.div>
          )}

          <m.div
            variants={fadeInUp}
            className="flex flex-col gap-4"
            data-tour="compete-challenge"
          >
            <WeeklyChallengeCard
              challenge={challenge}
              participation={participation}
              daysLeft={week.daysLeft}
              showCommunity={demo}
            />
            {!signedIn && demo && (
              <ClimbingCard entries={entries} currentUserId={currentUserId} />
            )}
          </m.div>

          {signedIn ? (
            <>
              <m.div variants={fadeInUp}>
                <CircleSection />
              </m.div>
              <m.div variants={fadeInUp}>
                <CircleFeed />
              </m.div>
            </>
          ) : (
            <>
              <m.div variants={fadeInUp}>
                <CircleSignInCard sampleBoard={demo} />
              </m.div>

              {/* The fixture leaderboard and feed are sample data: only in
                  sample-data mode, never presented to a real guest as people. */}
              {demo && (
                <m.div variants={fadeInUp} className="flex flex-col gap-4">
                  <FilterChipRow
                    label="Leaderboard scope"
                    options={scopeOptions}
                    selectedId={scope}
                    onSelect={(id) => setScope(id as LeaderboardScope)}
                  />
                  <Section title="XP Leaderboard">
                    <ul
                      aria-label="XP leaderboard"
                      className="divide-y divide-border/60 rounded-card border border-border/60"
                    >
                      {entries.map((entry) => (
                        <li key={entry.id}>
                          <LeaderboardRow
                            entry={entry}
                            onChallenge={
                              entry.isCurrentUser
                                ? undefined
                                : () => setChallengeTarget(entry)
                            }
                          />
                        </li>
                      ))}
                    </ul>
                  </Section>
                </m.div>
              )}

              {demo && (
                <m.div variants={fadeInUp}>
                  <Section title="Live from your circle">
                    <ul
                      aria-label="Recent circle activity"
                      className="divide-y divide-border/60 rounded-card border border-border/60 px-4"
                    >
                      {activity.map((event) => (
                        <li key={event.id}>
                          <ActivityFeedItem event={event} />
                        </li>
                      ))}
                    </ul>
                  </Section>
                </m.div>
              )}
            </>
          )}
        </m.div>
      </PageContainer>

      <ChallengeModal
        target={challengeTarget}
        onClose={() => setChallengeTarget(null)}
      />
    </>
  );
}
