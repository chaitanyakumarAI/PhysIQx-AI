"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { iconSize } from "@/constants/icons";

export interface SettingsPageHeaderProps {
  title: string;
  /** Where Back goes when there is no in-app page to return to. */
  fallbackHref?: string;
}

/**
 * Shared header for Settings and its sub-pages. Back returns to wherever the
 * athlete came from (these pages open from Settings, Home, Insights and the
 * command palette); opened directly, it goes to `fallbackHref`.
 */
export function SettingsPageHeader({ title, fallbackHref = "/profile/settings" }: SettingsPageHeaderProps) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push(fallbackHref);
  }

  return (
    <div className="flex items-center gap-3 pt-6">
      <IconButton label="Back" variant="ghost" onClick={goBack}>
        <ArrowLeft size={iconSize.sm} aria-hidden />
      </IconButton>
      <h1 className="font-display text-2xl font-bold">{title}</h1>
    </div>
  );
}
