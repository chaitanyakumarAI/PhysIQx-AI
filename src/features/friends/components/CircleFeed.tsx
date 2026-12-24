"use client";

import { useState } from "react";
import { Dumbbell, PartyPopper, Trophy, CalendarCheck, Shield } from "lucide-react";
import { Section } from "@/components/layout/Section";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import { cheeredByLabel, postAction, timeAgo } from "../lib/feed";
import { cheerPost, useFriends } from "../lib/friendsStore";
import type { FeedPost } from "../types";
import { MemberAvatar } from "./MemberAvatar";

const KIND_ICON = { pr: Trophy, workouts: Dumbbell, week: CalendarCheck, iron12: Shield } as const;

/**
 * "Live from your circle": milestones that posted themselves (PRs, workout
 * counts, full weeks) with one reaction, Cheer. No comments, no view counts.
 */
export function CircleFeed() {
  const { feed, status } = useFriends();
  const [error, setError] = useState<string | null>(null);
  const offline = status === "offline";

  async function cheer(post: FeedPost) {
    setError(null);
    try {
      await cheerPost(post.key);
    } catch {
      setError("Couldn't send the cheer. Check your connection.");
    }
  }

  return (
    <Section title="Live from your circle">
      {feed.length === 0 ? (
        <Card padding="md" className="text-sm text-foreground-secondary">
          New PRs, workout milestones and full weeks from you and your friends show up here. Cheer each other on.
        </Card>
      ) : (
        <ul aria-label="Circle milestones" className="divide-y divide-border/60 rounded-card border border-border/60">
          {feed.map((post) => {
            const Icon = KIND_ICON[post.kind];
            const cheeredBy = post.isMe ? cheeredByLabel(post) : null;
            return (
              <li key={post.key} className="flex items-center gap-3 px-4 py-3">
                <span className="relative shrink-0">
                  <MemberAvatar preset={post.avatarPreset} name={post.name} size="sm" />
                  <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-surface-elevated text-brand ring-2 ring-background">
                    <Icon size={11} aria-hidden />
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{post.isMe ? "You" : post.name}</span> {postAction(post)}
                  </p>
                  <p className="text-xs text-foreground-secondary">
                    {timeAgo(post.happenedAt)}
                    {cheeredBy && ` · ${cheeredBy}`}
                  </p>
                </div>
                {!post.isMe && (
                  <button
                    type="button"
                    onClick={() => void cheer(post)}
                    disabled={offline}
                    aria-pressed={post.cheeredByMe}
                    aria-label={post.cheeredByMe ? `Take back your cheer for ${post.name}` : `Cheer ${post.name}`}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:opacity-50",
                      post.cheeredByMe
                        ? "border-brand bg-brand text-zinc-950"
                        : "border-brand/50 text-brand hover:bg-brand/10",
                    )}
                  >
                    <PartyPopper size={14} aria-hidden />
                    {post.cheers > 0 ? post.cheers : "Cheer"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </Section>
  );
}
