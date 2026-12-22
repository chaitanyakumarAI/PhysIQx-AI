/**
 * Profile › Privacy switches. Stored in the profile store and synced with
 * the athlete's settings. The two friends switches are enforced on the
 * server (migration 012: get_circle, send_nudge, invite_preview,
 * accept_invite); the leaderboard one waits for real leaderboards.
 */
export interface PrivacyPreference {
  id: string;
  label: string;
  description: string;
}

/** Opt-in (owner decision 2026-11-02): progress photos are body photos. */
export const PHOTO_BACKUP = "photo-backup";

export const PRIVACY_PREFERENCES: PrivacyPreference[] = [
  {
    id: PHOTO_BACKUP,
    label: "Back up progress photos",
    description:
      "Keep a private copy in your account so photos come back on a new phone. Turning this off deletes the copies.",
  },
  {
    id: "leaderboard-visibility",
    label: "Show me on leaderboards",
    description: "Appear in Compete's XP leaderboards",
  },
  {
    id: "circle-activity-sharing",
    label: "Share my training with friends",
    description:
      "Friends see which days you trained and your milestones (never weights). Off: you show as private, and can still be nudged.",
  },
  {
    id: "friend-requests",
    label: "Let people add me with my link",
    description: "Anyone with your invite link or code can add you. Off: your link stops working.",
  },
];

export const DEFAULT_PRIVACY_PREFERENCES: Record<string, boolean> = {
  "leaderboard-visibility": true,
  "circle-activity-sharing": true,
  "friend-requests": true,
  [PHOTO_BACKUP]: false,
};
