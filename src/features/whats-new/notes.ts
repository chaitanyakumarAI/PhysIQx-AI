/**
 * Release notes for athletes who used the app before a change. Newest
 * first. Keep each one short: a title and two or three plain lines.
 */
export interface WhatsNewNote {
  id: string;
  /** When the change shipped (ISO). Only athletes onboarded before it see the note. */
  publishedAt: string;
  title: string;
  lines: string[];
  link?: { label: string; href: string };
}

export const WHATS_NEW_NOTES: WhatsNewNote[] = [
  {
    id: "2026-12-iron12",
    publishedAt: "2026-12-24T12:00:00+05:30",
    title: "Iron 12, monthly stamps and a race against yourself",
    lines: [
      "Iron 12: hit your weekly goal in 10 of 12 weeks. Join from Home; friends see your weeks.",
      "Finish 8 weekly quests in a month to earn that month's stamp.",
      "Repeat a workout and a bar races your last run of it.",
    ],
  },
  {
    id: "2026-12-friends",
    publishedAt: "2026-12-22T12:00:00+05:30",
    title: "Train with friends",
    lines: [
      "Add a training partner with your link and see each other's week on Compete.",
      "Nudge a friend on the days that count, and send them your plans.",
      "PRs and full weeks post themselves to your circle. Tap Cheer to cheer a friend on.",
      "Your December recap is on Home.",
    ],
    link: { label: "Open Compete", href: "/compete" },
  },
  {
    id: "2026-12-nyra-and-tour",
    publishedAt: "2026-12-21T12:00:00+05:30",
    title: "A calmer tour",
    lines: [
      "Nyra has new, wide-awake animations in the app tour.",
      "The tour's dialogue box no longer pops, and the cast is smaller.",
    ],
    link: { label: "Replay the tour", href: "/home?tour=1" },
  },
];
