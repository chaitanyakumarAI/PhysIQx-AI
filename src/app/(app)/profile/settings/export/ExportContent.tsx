"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";
import { PageContainer } from "@/components/layout/PageContainer";
import { SettingsPageHeader } from "@/features/profile/components/SettingsPageHeader";
import { useSessionStore, type CompletedSessionSummary } from "@/store/sessionStore";
import { useProfileStore } from "@/store/profileStore";
import { computeProgression } from "@/lib/gamification/progression";
import { todayIso } from "@/lib/dates";
import { computeStreak } from "@/lib/streakEngine";
import { useCardioStore } from "@/store/cardioStore";
import { usePlansStore } from "@/store/plansStore";

const includedItems = [
  "Complete workout history and set details",
  "Imported and synced cardio activities",
  "Your workout plans",
  "Body stats and logged weight trend history",
  "Unlocked achievements and milestone progress",
  "Custom logging preferences and notification rules",
];

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ExportContent() {
  const [downloadState, setDownloadState] = useState<{
    format: "json" | "csv" | null;
    successMessage: string | null;
  }>({
    format: null,
    successMessage: null,
  });

  // Only the athlete's own data — never demo or sample records.
  const allSessions = useSessionStore((state) => state.history);
  const cardio = useCardioStore((state) => state.activities);
  const plans = usePlansStore((state) => state.plans);
  const profileState = useProfileStore();
  const streak = computeStreak({
    sessions: allSessions,
    cardio,
    trainingDaysPerWeek: profileState.onboardingProfile?.trainingDaysPerWeek ?? 3,
    todayIso: todayIso(),
  });
  const progression = computeProgression(
    {
      sessions: allSessions,
      cardio,
      weighIns: profileState.weightEntries,
      profile: {
        displayName: profileState.displayName,
        sex: profileState.sex,
        birthYear: profileState.birthYear,
        heightCm: profileState.heightCm,
        currentBuild: profileState.currentBuild,
        goal: profileState.onboardingProfile?.goal ?? null,
        experienceLevel: profileState.onboardingProfile?.experienceLevel ?? null,
        goalBodyShape: profileState.onboardingProfile?.goalBodyShape ?? null,
        trainingDaysPerWeek: profileState.onboardingProfile?.trainingDaysPerWeek ?? 3,
      },
    },
    todayIso(),
  );

  function exportJSON() {
    const timestamp = new Date().toISOString().slice(0, 10);
    const archive = {
      meta: {
        app: "PhysIQx AI",
        version: "2.0.0",
        exportedAt: new Date().toISOString(),
        totalWorkouts: allSessions.length,
      },
      profile: {
        athlete: {
          displayName: profileState.displayName,
          sex: profileState.sex,
          birthYear: profileState.birthYear,
          currentBuild: profileState.currentBuild,
        },
        training: profileState.onboardingProfile,
        heightCm: profileState.heightCm,
        weightEntries: profileState.weightEntries,
        preferences: profileState.preferences,
        notifications: profileState.notificationPreferences,
      },
      training: {
        streak: {
          currentStreakDays: streak.currentStreakDays,
          longestStreakDays: streak.longestStreakDays,
        },
        sessions: allSessions,
        cardio,
        plans,
      },
      progression: {
        totalXp: progression.totalXp,
        level: progression.level.level,
        rank: progression.level.rank.name,
        collection: progression.collectibles.map((item) => ({
          id: item.id,
          name: item.tierLabel ? `${item.name} (${item.tierLabel})` : item.name,
          status: item.status,
          earnedOn: item.earnedOn,
          progress: Math.round(item.progress * 100),
        })),
      },
    };

    triggerDownload(
      JSON.stringify(archive, null, 2),
      `physiqx-archive-${timestamp}.json`,
      "application/json"
    );

    setDownloadState({
      format: "json",
      successMessage: `physiqx-archive-${timestamp}.json downloaded successfully with ${allSessions.length} workouts and profile data.`,
    });
  }

  function exportCSV() {
    const timestamp = new Date().toISOString().slice(0, 10);
    const headers = [
      "ID",
      "Date",
      "CompletedAt",
      "Title",
      "MissionId",
      "DurationMinutes",
      "SetsCompleted",
      "TotalVolumeKg",
      "XPEarned",
      "TopSetSummary",
      "Status",
    ];

    const rows = allSessions.map((s: CompletedSessionSummary) => {
      const topSet =
        s.topSets && s.topSets.length > 0
          ? `${s.topSets[0]?.exerciseName}: ${s.topSets[0]?.weightKg}kg x ${s.topSets[0]?.reps}`
          : "";
      return [
        `"${s.id}"`,
        `"${s.date}"`,
        `"${s.completedAt}"`,
        `"${s.title.replace(/"/g, '""')}"`,
        `"${s.missionId}"`,
        (s.durationSec / 60).toFixed(1),
        s.setsCompleted,
        s.totalVolumeKg,
        s.xpEarned,
        `"${topSet}"`,
        `"${s.status}"`,
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");

    triggerDownload(
      csvContent,
      `physiqx-workouts-${timestamp}.csv`,
      "text/csv;charset=utf-8;"
    );

    setDownloadState({
      format: "csv",
      successMessage: `physiqx-workouts-${timestamp}.csv downloaded successfully (${allSessions.length} ${allSessions.length === 1 ? "session" : "sessions"}).`,
    });
  }

  return (
    <PageContainer>
      <SettingsPageHeader title="Export data" />
      <Card padding="lg" className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-elevated text-foreground-secondary">
            <FileText size={iconSize.md} aria-hidden />
          </span>
          <div>
            <p className="font-semibold">Export & Data Portability</p>
            <p className="text-xs text-foreground-secondary">
              Download an offline-first copy of everything PhysIQx tracks for you.
            </p>
          </div>
        </div>

        <ul className="flex flex-col gap-2 text-xs text-foreground-secondary">
          {includedItems.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />
              {item}
            </li>
          ))}
        </ul>

        {downloadState.successMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-field border border-brand/30 bg-brand/10 p-3.5 text-xs text-brand"
          >
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <div className="flex-1 font-medium leading-relaxed">
              {downloadState.successMessage}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 pt-1">
          <Button
            size="lg"
            fullWidth
            onClick={exportJSON}
            className="flex items-center justify-center gap-2"
          >
            <Download size={iconSize.sm} aria-hidden />
            Export Full JSON Archive
          </Button>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={exportCSV}
            className="flex items-center justify-center gap-2"
          >
            <FileSpreadsheet size={iconSize.sm} aria-hidden />
            Export Workouts as CSV
          </Button>
        </div>

        <div className="flex items-center gap-2 border-t border-border/40 pt-3 text-[11px] text-foreground-secondary">
          <ShieldCheck size={14} className="text-brand shrink-0" />
          <span>Your data stays on your device. Exports are generated purely client-side.</span>
        </div>
      </Card>
    </PageContainer>
  );
}
