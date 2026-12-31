/**
 * The short label above a tip ("Progression", "Weekly goal"), from the
 * rule that wrote it (lib/coachEngine ids). Tells the athlete what the tip
 * is about at a glance, instead of a generic "Coach" on every card.
 */
const TOPICS: [prefix: string, topic: string][] = [
  ["resume-session", "In progress"],
  ["first-workout", "Get started"],
  ["comeback", "Comeback"],
  ["high-load", "Recovery"],
  ["rest-day", "Recovery"],
  ["done-today", "Today"],
  ["pr-", "Record"],
  ["progress-", "Progression"],
  ["stalled-", "Plateau"],
  ["streak-", "Streak"],
  ["week-", "Weekly goal"],
  ["calibration", "Setup"],
  ["pick-build", "Setup"],
  ["weakest-", "Balance"],
  ["weigh-in", "Body"],
];

export function coachTopic(id: string): string {
  return TOPICS.find(([prefix]) => id.startsWith(prefix))?.[1] ?? "Tip";
}
