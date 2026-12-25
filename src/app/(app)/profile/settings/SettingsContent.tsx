"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import { Section } from "@/components/layout/Section";
import { SettingsList } from "@/features/profile/components/SettingsList";
import { SettingsPageHeader } from "@/features/profile/components/SettingsPageHeader";
import { SETTINGS_GROUPS } from "@/features/profile/lib/settings";

/** Everything that used to crowd Profile, grouped. */
export function SettingsContent() {
  return (
    <PageContainer>
      <SettingsPageHeader title="Settings" fallbackHref="/profile" />
      {SETTINGS_GROUPS.map((group) => (
        <Section key={group.id} title={group.title}>
          <SettingsList items={group.items} label={group.title} />
        </Section>
      ))}
    </PageContainer>
  );
}
