"use client";

import { useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { SegmentedProgress } from "@/components/ui/SegmentedProgress";
import { todayIso } from "@/lib/dates";
import { lastTrainedLabel } from "../lib/circle";
import { removeFromCircle } from "../lib/friendsStore";
import type { CircleMember } from "../types";
import { MemberAvatar } from "./MemberAvatar";

/** A friend's week at a glance, and the way to remove them. */
export function FriendSheet({
  member,
  onClose,
}: {
  member: CircleMember | null;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  function close() {
    setConfirm(false);
    setError(false);
    onClose();
  }

  async function remove() {
    if (!member) return;
    setBusy(true);
    setError(false);
    try {
      await removeFromCircle(member.id);
      close();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={member !== null}
      onClose={close}
      title={member?.name ?? "Friend"}
      hideTitle
    >
      {member && (
        <div className="flex flex-col gap-5 pb-2">
          <div className="flex items-center gap-4">
            <MemberAvatar
              preset={member.avatarPreset}
              name={member.name}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-bold">
                {member.name}
              </h2>
              {member.friendsSince && (
                <p className="text-sm text-foreground-secondary">
                  In your circle since{" "}
                  {new Date(member.friendsSince).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>
          {!member.sharesDays ? (
            <p className="rounded-field border border-border/60 p-3 text-sm text-foreground-secondary">
              {member.name} keeps their training days private. You can still
              nudge them.
            </p>
          ) : (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex flex-col gap-2 rounded-field border border-border/60 p-3">
                <dt className="text-foreground-secondary">This week</dt>
                <dd className="font-semibold">
                  {member.daysThisWeek} of {member.weeklyTarget} days
                </dd>
                <SegmentedProgress
                  value={member.daysThisWeek}
                  total={member.weeklyTarget}
                  label="This week's training days"
                />
              </div>
              <div className="flex flex-col gap-2 rounded-field border border-border/60 p-3">
                <dt className="text-foreground-secondary">Last trained</dt>
                <dd className="font-semibold">
                  {lastTrainedLabel(member.lastTrainedOn, todayIso())}
                </dd>
              </div>
            </dl>
          )}
          {confirm ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-foreground-secondary">
                You&apos;ll leave each other&apos;s circle. You can add each
                other again with a link.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => setConfirm(false)}>
                  Cancel
                </Button>
                <Button variant="danger" onClick={remove} disabled={busy}>
                  {busy ? "Removing…" : "Remove"}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirm(true)}>
              Remove from circle
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              Couldn&apos;t remove them right now. Try again.
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
