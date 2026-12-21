"use client";

import { useState } from "react";
import { Check, UserPlus } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { iconSize } from "@/constants/icons";
import { userPlanSchema } from "@/lib/planSchema";
import { cn } from "@/lib/utils";
import type { UserPlan } from "@/types/plan";
import { sendPlanToFriends, useFriends } from "../lib/friendsStore";
import { InviteSheet } from "./InviteSheet";
import { MemberAvatar } from "./MemberAvatar";

/** Send a copy of one of your plans to friends in your circle. */
export function SharePlanSheet({ plan, onClose }: { plan: UserPlan | null; onClose: () => void }) {
  const friends = useFriends();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const others = friends.members.filter((member) => !member.isMe);
  const offline = friends.status === "offline";

  function close() {
    setPicked(new Set());
    setResult(null);
    onClose();
  }

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function send() {
    if (!plan) return;
    const valid = userPlanSchema.safeParse(plan);
    if (!valid.success) {
      setResult("This plan has something the app can't send. Open it in the editor and save it again.");
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const sent = await sendPlanToFriends([...picked], valid.data);
      setResult(`Sent to ${sent} ${sent === 1 ? "friend" : "friends"}. They'll find it on Home.`);
      setPicked(new Set());
    } catch (error) {
      setResult(
        error instanceof Error && /share_limit/.test(error.message)
          ? "You've shared a lot today. Try again tomorrow."
          : "Couldn't send it. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BottomSheet open={plan !== null && !inviteOpen} onClose={close} title={`Share "${plan?.name ?? "plan"}"`}>
        <div className="flex flex-col gap-4 pb-2">
          <p className="text-sm text-foreground-secondary">
            Friends get their own copy. Your later edits don&apos;t change theirs.
          </p>
          {friends.status === "unavailable" ? (
            <p className="text-sm">Friends is almost ready. Check back soon.</p>
          ) : others.length === 0 ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm">Add a friend to your circle first.</p>
              <Button variant="secondary" onClick={() => setInviteOpen(true)} disabled={offline}>
                <UserPlus size={iconSize.sm} aria-hidden />
                Add a friend
              </Button>
            </div>
          ) : (
            <ul className="flex max-h-[45vh] flex-col gap-2 overflow-y-auto" aria-label="Choose friends">
              {others.map((member) => {
                const on = picked.has(member.id);
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(member.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-field border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
                        on ? "border-brand/60 bg-brand/10" : "border-border/60 hover:border-border",
                      )}
                    >
                      <MemberAvatar preset={member.avatarPreset} name={member.name} size="sm" />
                      <span className="flex-1 truncate text-sm font-semibold">{member.name}</span>
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full border",
                          on ? "border-brand bg-brand text-zinc-950" : "border-border",
                        )}
                      >
                        {on && <Check size={14} aria-hidden />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {others.length > 0 && (
            <Button onClick={send} disabled={picked.size === 0 || busy || offline}>
              {busy ? "Sending…" : picked.size > 0 ? `Send to ${picked.size} ${picked.size === 1 ? "friend" : "friends"}` : "Choose friends"}
            </Button>
          )}
          <p role="status" className="min-h-5 text-sm text-foreground">
            {result}
          </p>
        </div>
      </BottomSheet>
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </>
  );
}
