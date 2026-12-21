"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { mockExercises } from "@/data/exercises";
import { userPlanSchema } from "@/lib/planSchema";
import { usePlansStore } from "@/store/plansStore";
import type { UserPlan } from "@/types/plan";
import { answerShare } from "../lib/friendsStore";
import type { InboxShare } from "../types";

const exerciseName = new Map(mockExercises.map((exercise) => [exercise.id, exercise.name]));

/** "3×5" when every set asks the same reps, else "3 sets". */
function setsLabel(sets: UserPlan["days"][number]["exercises"][number]["sets"]): string {
  const reps = sets[0]?.targetReps;
  const uniform = sets.every((set) => set.targetReps === reps && !set.toFailure && !set.durationSeconds);
  return uniform && reps ? `${sets.length}×${reps}` : `${sets.length} ${sets.length === 1 ? "set" : "sets"}`;
}

/**
 * A copy of the sender's plan with ids taken from the share: never collides
 * with your own plans, and saving the same share twice replaces the first
 * copy instead of duplicating it.
 */
export function copySharedPlan(plan: UserPlan, shareId: string, fromName: string): UserPlan {
  const key = shareId.replace(/-/g, "").slice(0, 12);
  return {
    ...plan,
    id: `plan-shared-${key}`,
    name: plan.name.trim() ? plan.name : `${fromName}'s plan`,
    days: plan.days.map((day, index) => ({ ...day, id: `day-${index + 1}-${key}` })),
  };
}

/** Preview a plan a friend sent, then save a copy or dismiss it. */
export function SharedPlanSheet({ share, onClose }: { share: InboxShare | null; onClose: () => void }) {
  const savePlan = usePlansStore((state) => state.savePlan);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const parsed = useMemo(() => (share ? userPlanSchema.safeParse(share.plan) : null), [share]);
  const plan = parsed?.success ? parsed.data : null;

  function close() {
    setSaved(false);
    setError(false);
    onClose();
  }

  async function respond(status: "saved" | "dismissed") {
    if (!share) return;
    setBusy(true);
    setError(false);
    // A copy, not made active: following it is the athlete's choice on Train.
    if (status === "saved" && plan) savePlan(copySharedPlan(plan, share.id, share.name), { activate: false });
    try {
      await answerShare(share.id, status);
      if (status === "saved") setSaved(true);
      else close();
    } catch {
      // Saved locally already; the server just didn't hear the answer.
      if (status === "saved") setSaved(true);
      else setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={share !== null} onClose={close} title={plan ? plan.name : "Shared plan"}>
      {share && (
        <div className="flex flex-col gap-4 pb-2">
          <p className="text-sm text-foreground-secondary">From {share.name}</p>
          {!plan ? (
            <p className="text-sm">This plan can&apos;t be opened. Ask {share.name} to send it again.</p>
          ) : saved ? (
            <div className="flex flex-col gap-3">
              <p className="font-semibold">Saved to My plans.</p>
              <p className="text-sm text-foreground-secondary">It&apos;s yours to edit. Make it active from Train when you want to follow it.</p>
              <Button asChild>
                <Link href="/train" onClick={close}>
                  Open Train
                </Link>
              </Button>
            </div>
          ) : (
            <ul className="flex max-h-[45vh] flex-col gap-3 overflow-y-auto">
              {plan.days.map((day) => (
                <li key={day.id} className="rounded-field border border-border/60 p-3">
                  <p className="text-sm font-semibold">{day.name || "Workout"}</p>
                  <p className="text-xs text-foreground-secondary">
                    {day.exercises
                      .map((exercise) => `${exerciseName.get(exercise.exerciseId) ?? "Exercise"} ${setsLabel(exercise.sets)}`)
                      .join(", ") || "No exercises"}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!saved && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => void respond("dismissed")} disabled={busy}>
                Dismiss
              </Button>
              <Button onClick={() => void respond("saved")} disabled={busy || !plan}>
                Save to my plans
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              Couldn&apos;t reach the server. Try again.
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
