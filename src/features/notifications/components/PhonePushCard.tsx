"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, BellOff, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { iconSize } from "@/constants/icons";
import {
  VAPID_PUBLIC_KEY,
  currentPushState,
  sendTestPush,
  turnOffPush,
  turnOnPush,
  type PushPreferences,
  type PushState,
} from "@/lib/push/webPush";
import { useSyncState } from "@/lib/sync/pullClient";
import { cn } from "@/lib/utils";

interface PhonePushCardProps {
  preferences: PushPreferences;
}

const COPY: Record<PushState, { title: string; body: string }> = {
  unsupported: {
    title: "Not available here",
    body: "This browser can't show notifications. The PhysIQx app on Android can.",
  },
  blocked: {
    title: "Blocked on this phone",
    body: "Allow notifications for PhysIQx in your phone's settings, then come back here.",
  },
  off: {
    title: "Off on this phone",
    body: "Friends' nudges, cheers and shared plans, and a 6 pm reminder on days you haven't trained yet.",
  },
  on: {
    title: "On for this phone",
    body: "Friends' nudges, cheers and shared plans, and a 6 pm reminder on days you haven't trained yet.",
  },
};

/**
 * Settings › Notifications: turn lock-screen notifications on for this
 * phone (lib/push/webPush). Signed-in accounts only: the server sends them,
 * and a guest's data never leaves the phone.
 */
export function PhonePushCard({ preferences }: PhonePushCardProps) {
  const { account } = useSyncState();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void currentPushState().then((next) => active && setState(next));
    return () => {
      active = false;
    };
  }, []);

  // No key in this build: the feature isn't switched on yet, so say nothing.
  if (!VAPID_PUBLIC_KEY || state === null) return null;

  async function run(action: () => Promise<PushState | boolean>, done?: (result: PushState | boolean) => string | null) {
    setBusy(true);
    setNote(null);
    try {
      const result = await action();
      if (typeof result === "string") setState(result);
      setNote(done?.(result) ?? null);
    } catch {
      setNote("That didn't go through. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[state];
  const Icon = state === "on" ? BellRing : state === "blocked" ? BellOff : Smartphone;

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            state === "on" ? "bg-brand/15 text-brand" : "bg-white/[0.06] text-foreground-secondary",
          )}
        >
          <Icon size={iconSize.sm} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
            Phone notifications
          </p>
          <p className="mt-0.5 font-semibold">{account ? copy.title : "Sign in to turn these on"}</p>
          <p className="mt-1 text-sm text-foreground-secondary">
            {account
              ? copy.body
              : "Lock-screen notifications come from your account, so they need you signed in. The bell on Home works either way."}
          </p>
        </div>
      </div>

      {!account ? (
        <Button asChild size="sm" variant="secondary" className="self-start">
          <Link href="/login">Sign in</Link>
        </Button>
      ) : state === "off" ? (
        <Button
          size="sm"
          className="self-start"
          disabled={busy}
          onClick={() =>
            run(
              () => turnOnPush(preferences),
              (result) => (result === "blocked" ? "Notifications were blocked. You can allow them in your phone's settings." : null),
            )
          }
        >
          {busy ? "Turning on…" : "Turn on"}
        </Button>
      ) : state === "on" ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() =>
              run(sendTestPush, (ok) => (ok ? "Sent. It should arrive in a few seconds." : "Couldn't send a test right now."))
            }
          >
            Send a test
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(turnOffPush)}>
            Turn off
          </Button>
        </div>
      ) : null}

      {note && (
        <p role="status" className="text-xs text-foreground-secondary">
          {note}
        </p>
      )}
    </Card>
  );
}
