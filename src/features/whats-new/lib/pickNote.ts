import type { WhatsNewNote } from "../notes";

/** Notes older than this stop showing, dismissed or not. */
export const NOTE_LIFETIME_DAYS = 30;

/**
 * The note to show: the newest one that is already published, still fresh,
 * not dismissed, and describes a change this athlete lived through (they
 * finished onboarding before it shipped). A new user has nothing to relearn.
 */
export function pickWhatsNewNote(
  notes: readonly WhatsNewNote[],
  { onboardedAt, dismissed, now }: { onboardedAt: string | null | undefined; dismissed: ReadonlySet<string>; now: Date },
): WhatsNewNote | null {
  if (!onboardedAt) return null;
  const onboarded = Date.parse(onboardedAt);
  if (Number.isNaN(onboarded)) return null;
  const nowMs = now.getTime();
  const eligible = notes.filter((note) => {
    const published = Date.parse(note.publishedAt);
    return (
      !dismissed.has(note.id) &&
      published <= nowMs &&
      nowMs - published <= NOTE_LIFETIME_DAYS * 86_400_000 &&
      onboarded < published
    );
  });
  eligible.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return eligible[0] ?? null;
}
