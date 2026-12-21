"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSyncState } from "@/lib/sync/pullClient";
import { takePendingInvite } from "../lib/pendingInvite";

/**
 * Finishes an invite that was opened while signed out: once an account is
 * signed in (after log-in, sign-up or onboarding), go back to the invite.
 */
export function PendingInviteWatcher() {
  const { account } = useSyncState();
  const router = useRouter();
  useEffect(() => {
    if (!account) return;
    const code = takePendingInvite();
    if (code) router.push(`/add/${code}`);
  }, [account, router]);
  return null;
}
