"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Logo } from "@/features/shared/components/Logo";
import { createClient } from "@/lib/supabase/client";
import { acceptInvite, FriendsUnavailableError } from "../api/friendsApi";
import type { InvitePreview } from "../api/invitePreview";
import { clearPendingInvite, rememberPendingInvite } from "../lib/pendingInvite";
import { refreshFriends } from "../lib/friendsStore";
import type { AcceptStatus } from "../types";
import { MemberAvatar } from "./MemberAvatar";

export interface AddFriendScreenProps {
  /** Normalized code, or null when the link is malformed. */
  code: string | null;
  preview: InvitePreview;
}

type Phase = "checking" | "signed-out" | "ready" | "adding" | AcceptStatus | "failed" | "unavailable";

/**
 * Where an invite link lands. Signed in: one tap adds them. Signed out: the
 * invite is kept on the device and finished after sign-up or log-in.
 */
export function AddFriendScreen({ code, preview }: AddFriendScreenProps) {
  const [phase, setPhase] = useState<Phase>("checking");
  // "unknown": the server couldn't be checked, so offer to add anyway.
  const usable = code !== null && preview.status !== "missing";
  const inviter = preview.status === "found" ? preview : null;

  useEffect(() => {
    if (!code || !usable) return;
    let live = true;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!live) return;
        if (data.session) {
          clearPendingInvite();
          setPhase("ready");
        } else {
          rememberPendingInvite(code);
          setPhase("signed-out");
        }
      })
      .catch(() => live && setPhase("signed-out"));
    return () => {
      live = false;
    };
  }, [code, usable]);

  async function add() {
    if (!code) return;
    setPhase("adding");
    try {
      const { status } = await acceptInvite(code);
      setPhase(status);
      if (status === "added") {
        const { data } = await createClient().auth.getSession();
        void refreshFriends(data.session?.user.id ?? null, true);
      }
    } catch (error) {
      setPhase(error instanceof FriendsUnavailableError ? "unavailable" : "failed");
    }
  }

  const name = inviter?.name ?? "Your friend";
  let content: React.ReactNode;
  if (!usable || phase === "not_found" || phase === "closed") {
    content = (
      <>
        <h1 className="font-display text-2xl font-bold">This invite doesn&apos;t work anymore</h1>
        <p className="text-sm text-foreground-secondary">
          {phase === "closed"
            ? "Your friend has turned off adding by link. Ask them to turn it on in Profile › Privacy."
            : "The link may have been reset. Ask your friend to send you a new one."}
        </p>
        <Button asChild fullWidth>
          <Link href="/home">Open PhysIQx</Link>
        </Button>
      </>
    );
  } else {
    const done = phase === "added" || phase === "already";
    content = (
      <>
        <MemberAvatar preset={inviter?.avatarPreset ?? null} name={name} size="xl" className="ring-4 ring-brand/30" />
        <h1 className="font-display text-2xl font-bold">
          {phase === "added"
            ? `You and ${name} are training partners`
            : phase === "already"
              ? `${name} is already in your circle`
              : `${name} wants to train with you`}
        </h1>
        <p className="text-sm text-foreground-secondary">
          {done
            ? "You'll see each other's week on Compete, and can nudge each other when it counts."
            : "Friends see each other's training days this week and can nudge each other. Never weights, body data or photos."}
        </p>
        {phase === "signed-out" && (
          <>
            <div className="grid w-full grid-cols-2 gap-2">
              <Button asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/login">Log in</Link>
              </Button>
            </div>
            <p className="text-xs text-foreground-secondary">We&apos;ll add {name} as soon as you&apos;re signed in.</p>
          </>
        )}
        {(phase === "ready" || phase === "adding" || phase === "failed") && (
          <Button fullWidth size="lg" onClick={add} disabled={phase === "adding"}>
            {phase === "adding" ? "Adding…" : `Add ${name}`}
          </Button>
        )}
        {phase === "failed" && (
          <p role="alert" className="text-sm text-danger">Couldn&apos;t add them. Check your connection and try again.</p>
        )}
        {phase === "self" && <p className="text-sm">This is your own link. Send it to a friend instead.</p>}
        {phase === "full" && <p className="text-sm">One of your circles is full (30 people).</p>}
        {phase === "unavailable" && <p className="text-sm">Friends is almost ready. Try again soon.</p>}
        {(done || phase === "self") && (
          <Button asChild fullWidth size="lg">
            <Link href="/compete">Open my circle</Link>
          </Button>
        )}
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col items-center justify-center gap-8 px-6 py-10">
      <Logo />
      <Card padding="lg" className="flex w-full flex-col items-center gap-4 text-center" aria-busy={phase === "checking"}>
        {content}
      </Card>
    </main>
  );
}
