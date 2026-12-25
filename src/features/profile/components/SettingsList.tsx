import { cn } from "@/lib/utils";
import type { SettingsItem } from "../types";
import { SettingsRow } from "./SettingsRow";

export interface SettingsListProps {
  items: SettingsItem[];
  label: string;
  className?: string;
}

/** A bordered list of settings rows. */
export function SettingsList({ items, label, className }: SettingsListProps) {
  return (
    <ul aria-label={label} className={cn("divide-y divide-border/60 rounded-card border border-border/60", className)}>
      {items.map((item) => (
        <li key={item.id}>
          <SettingsRow item={item} />
        </li>
      ))}
    </ul>
  );
}
