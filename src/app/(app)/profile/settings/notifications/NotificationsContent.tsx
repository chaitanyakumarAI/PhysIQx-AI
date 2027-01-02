"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { PageContainer } from "@/components/layout/PageContainer";
import { SettingsPageHeader } from "@/features/profile/components/SettingsPageHeader";
import { useProfileStore } from "@/store/profileStore";
import { DEFAULT_NOTIFICATION_PREFERENCES, NOTIFICATION_SWITCHES } from "@/lib/notifications";
import { syncPushPreferences } from "@/lib/push/webPush";
import { PhonePushCard } from "@/features/notifications/components/PhonePushCard";

interface NotificationPref {
  id: string;
  label: string;
  description: string;
}

// Every switch here controls something in the inbox (lib/notifications).
const prefs: NotificationPref[] = [
  {
    id: NOTIFICATION_SWITCHES.reminders,
    label: "Workout reminders",
    description: "In the evening, when today's workout from your plan hasn't started",
  },
  {
    id: NOTIFICATION_SWITCHES.streak,
    label: "Streak alerts",
    description: "When skipping today would end your streak",
  },
  {
    id: NOTIFICATION_SWITCHES.progress,
    label: "Records and rewards",
    description: "Personal records, quests, stamps, weekly goals and Iron 12 weeks",
  },
  {
    id: NOTIFICATION_SWITCHES.friends,
    label: "Friends",
    description: "Cheers, nudges and plans friends share with you",
  },
  {
    id: NOTIFICATION_SWITCHES.circle,
    label: "Circle milestones",
    description: "When a friend sets a PR, hits their week or banks an Iron 12 week",
  },
];

export function NotificationsContent() {
  const storePrefs = useProfileStore((state) => state.notificationPreferences);
  const updateStorePrefs = useProfileStore((state) => state.updateNotificationPreferences);

  // SSR-safe state initialized from defaults, synced with store on hydration
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const activePrefs = mounted && storePrefs ? storePrefs : DEFAULT_NOTIFICATION_PREFERENCES;
  const isOn = (id: string) => activePrefs[id] ?? DEFAULT_NOTIFICATION_PREFERENCES[id] ?? false;
  // What the phone (lock screen) gets: the same two switches as the inbox.
  const pushPreferences = {
    reminders: isOn(NOTIFICATION_SWITCHES.reminders),
    friends: isOn(NOTIFICATION_SWITCHES.friends),
  };

  function toggle(id: string, checked: boolean) {
    updateStorePrefs({ [id]: checked });
    if (id === NOTIFICATION_SWITCHES.reminders || id === NOTIFICATION_SWITCHES.friends) {
      void syncPushPreferences({ ...pushPreferences, [id === NOTIFICATION_SWITCHES.reminders ? "reminders" : "friends"]: checked }).catch(
        () => undefined,
      );
    }
  }

  return (
    <PageContainer>
      <SettingsPageHeader title="Notifications" />
      {mounted && <PhonePushCard preferences={pushPreferences} />}
      <Card padding="none" className="divide-y divide-border/60">
        {prefs.map((pref) => (
          <div key={pref.id} className="flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{pref.label}</p>
              <p className="text-sm text-foreground-secondary">{pref.description}</p>
            </div>
            <Switch
              checked={isOn(pref.id)}
              onChange={(checked) => toggle(pref.id, checked)}
              label={pref.label}
            />
          </div>
        ))}
      </Card>
    </PageContainer>
  );
}
