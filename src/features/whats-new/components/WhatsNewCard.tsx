"use client";

import { useState } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";
import { iconSize } from "@/constants/icons";
import { useProfileStore } from "@/store/profileStore";
import { WHATS_NEW_NOTES } from "../notes";
import { pickWhatsNewNote } from "../lib/pickNote";
import { dismissNote, useDismissedNotes } from "../lib/dismissedNotes";

/**
 * "What changed": one compact, dismissible card for athletes who used the
 * app before a change shipped. Renders nothing when there's no note.
 */
export function WhatsNewCard() {
  const onboardedAt = useProfileStore((state) => state.onboardingProfile?.completedAt);
  const dismissed = useDismissedNotes();
  const [now] = useState(() => new Date());
  const note = pickWhatsNewNote(WHATS_NEW_NOTES, { onboardedAt, dismissed, now });
  if (!note) return null;

  return (
    <section
      aria-label="What's new"
      className="flex items-start gap-3 rounded-field border border-brand/30 bg-brand/10 px-4 py-3 text-sm"
    >
      <Megaphone size={iconSize.xs} className="mt-0.5 shrink-0 text-brand" aria-hidden />
      <div className="flex flex-1 flex-col gap-1">
        <p className="font-semibold text-foreground">{note.title}</p>
        {note.lines.map((line) => (
          <p key={line} className="text-foreground-secondary">
            {line}
          </p>
        ))}
        {note.link && (
          <Link
            href={note.link.href}
            onClick={() => dismissNote(note.id)}
            className="mt-1 self-start font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
          >
            {note.link.label}
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={() => dismissNote(note.id)}
        aria-label="Dismiss"
        className="-mr-2 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-foreground-secondary hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60"
      >
        <X size={iconSize.xs} aria-hidden />
      </button>
    </section>
  );
}
