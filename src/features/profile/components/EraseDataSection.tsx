"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { iconSize } from "@/constants/icons";
import { deleteAccountAndClear, eraseGuestData, useSyncState } from "@/lib/sync/pullClient";

const CONFIRM_WORD = "DELETE";

/**
 * Privacy › Delete account (signed in) or Erase my data (guest). Signed-in
 * deletion is permanent and cloud-wide, so it asks for the word typed out;
 * a guest's erase only touches this device.
 */
export function EraseDataSection() {
  const router = useRouter();
  const { account } = useSyncState();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = Boolean(account);
  const confirmed = !signedIn || typed.trim().toUpperCase() === CONFIRM_WORD;

  function close() {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  async function erase() {
    setBusy(true);
    setError(null);
    const result = signedIn ? await deleteAccountAndClear() : await eraseGuestData();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <Card padding="none">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
        >
          <Trash2 size={iconSize.sm} aria-hidden className="shrink-0 text-red-400" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-red-400">
              {signedIn ? "Delete account" : "Erase my data"}
            </span>
            <span className="block text-sm text-foreground-secondary">
              {signedIn
                ? "Permanently remove your account, workouts, photos and settings everywhere."
                : "Remove every workout, photo and setting stored on this device."}
            </span>
          </span>
        </button>
      </Card>

      <BottomSheet
        open={open}
        onClose={close}
        title={signedIn ? "Delete your account?" : "Erase your data?"}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-foreground-secondary">
            {signedIn
              ? "This permanently deletes your account and everything in it — workouts, cardio, weigh-ins, plans, photos, XP and settings — from the cloud and this device. It can't be undone. Export your data first if you want a copy (Settings › Export)."
              : "This removes every workout, cardio session, weigh-in, plan, photo and setting from this device. Nothing is in the cloud, so it can't be undone."}
          </p>
          {signedIn && (
            <Input
              label={`Type ${CONFIRM_WORD} to confirm`}
              autoComplete="off"
              autoCapitalize="characters"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button
            fullWidth
            variant="danger"
            disabled={!confirmed}
            loading={busy}
            onClick={() => void erase()}
          >
            {signedIn ? "Delete my account" : "Erase everything"}
          </Button>
          <Button fullWidth variant="ghost" disabled={busy} onClick={close}>
            Keep it
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
