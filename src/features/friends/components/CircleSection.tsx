"use client";

import { useMemo, useState } from "react";
import { UserPlus, WifiOff } from "lucide-react";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { iconSize } from "@/constants/icons";
import { rankCircle } from "../lib/circle";
import { nudgeFriend, refreshFriends, useFriends } from "../lib/friendsStore";
import type { CircleMember, NudgeResult } from "../types";
import { CircleRow } from "./CircleRow";
import { FriendSheet } from "./FriendSheet";
import { InviteSheet } from "./InviteSheet";

/** Gemini-made art for the empty circle (public/friends/). Null: text only. */
export const CIRCLE_EMPTY_ART: string | null = "/friends/circle-empty.webp";

const NUDGE_MESSAGES: Record<NudgeResult, (name: string) => string> = {
  sent: (name) => `Nudge sent. ${name} will see it when they open the app.`,
  too_soon: (name) => `You've already nudged ${name} today.`,
  trained_today: (name) => `${name} already trained today.`,
  week_done: (name) => `${name} has already hit this week. Rest days count.`,
  limit: () => "That's a lot of nudges for one day. Try again tomorrow.",
  not_friends: (name) => `${name} isn't in your circle anymore.`,
};

/**
 * The real circle on Compete: you and your friends ranked by how much of
 * this week's plan each has done, with one-tap nudges.
 */
export function CircleSection() {
  const friends = useFriends();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [open, setOpen] = useState<CircleMember | null>(null);
  const [nudging, setNudging] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const ranked = useMemo(() => rankCircle(friends.members), [friends.members]);
  const offline = friends.status === "offline";
  const hasFriends = friends.members.some((member) => !member.isMe);

  async function nudge(member: CircleMember) {
    setNudging(member.id);
    setMessage(null);
    try {
      const result = await nudgeFriend(member.id);
      setMessage(NUDGE_MESSAGES[result](member.name));
    } catch {
      setMessage("Couldn't send the nudge. Check your connection.");
    } finally {
      setNudging(null);
    }
  }

  const addButton = (
    <Button variant="secondary" size="sm" onClick={() => setInviteOpen(true)} disabled={offline}>
      <UserPlus size={iconSize.xs} aria-hidden />
      Add friend
    </Button>
  );

  let body: React.ReactNode;
  if (friends.status === "unavailable") {
    body = (
      <Card padding="lg" className="text-sm text-foreground-secondary">
        Friends is almost ready. Check back soon.
      </Card>
    );
  } else if (friends.members.length === 0 && (friends.status === "loading" || friends.status === "idle")) {
    body = (
      <div className="flex flex-col gap-2" aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  } else if (friends.members.length === 0 && friends.status === "error") {
    body = (
      <Card padding="lg" className="flex flex-col items-start gap-3 text-sm">
        <span className="text-foreground-secondary">Couldn&apos;t load your circle.</span>
        <Button variant="secondary" size="sm" onClick={() => void refreshFriends(friends.account, true)}>
          Try again
        </Button>
      </Card>
    );
  } else if (!hasFriends && !offline) {
    body = (
      <Card padding="none" className="overflow-hidden">
        {CIRCLE_EMPTY_ART && (
          // eslint-disable-next-line @next/next/no-img-element -- static art, sized by CSS
          <img
            src={CIRCLE_EMPTY_ART}
            alt=""
            className="aspect-[16/9] w-full object-cover"
            onError={(event) => (event.currentTarget.style.display = "none")}
          />
        )}
        <div className="flex flex-col gap-3 p-5">
          <h3 className="font-display text-lg font-bold">Train with a partner</h3>
          <p className="text-sm text-foreground-secondary">
            People with a training partner keep showing up. Add a friend and you&apos;ll see each other&apos;s week
            here, and can nudge each other on the days that count.
          </p>
          <Button onClick={() => setInviteOpen(true)} className="self-start">
            <UserPlus size={iconSize.sm} aria-hidden />
            Invite a friend
          </Button>
        </div>
      </Card>
    );
  } else {
    body = (
      <ul aria-label="Your circle this week" className="divide-y divide-border/60 overflow-hidden rounded-card border border-border/60">
        {ranked.map((member) => (
          <li key={member.id}>
            <CircleRow
              member={member}
              busy={offline || nudging === member.id}
              onNudge={() => void nudge(member)}
              onOpen={() => setOpen(member)}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Section title="Your circle" action={hasFriends ? addButton : undefined}>
      <div className="flex flex-col gap-3">
        {offline && (
          <p className="inline-flex items-center gap-2 text-xs text-foreground-secondary">
            <WifiOff size={iconSize.xs} aria-hidden />
            Offline. Showing your circle from{" "}
            {friends.updatedAt
              ? new Date(friends.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
              : "earlier"}
            .
          </p>
        )}
        {body}
        <p role="status" className="min-h-5 text-sm text-foreground-secondary">
          {message}
        </p>
      </div>
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <FriendSheet member={open} onClose={() => setOpen(null)} />
    </Section>
  );
}
