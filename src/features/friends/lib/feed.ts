import type { FeedPost } from "../types";

/** "Bench Press", "Bench Press and Back Squat", "Bench Press, Back Squat and 2 more". */
function listLifts(lifts: readonly string[]): string {
  if (lifts.length <= 1) return lifts[0] ?? "a lift";
  if (lifts.length === 2) return `${lifts[0]} and ${lifts[1]}`;
  return `${lifts[0]}, ${lifts[1]} and ${lifts.length - 2} more`;
}

/** What happened, after the name: "set a new PR on Bench Press". */
export function postAction(post: FeedPost): string {
  const their = post.isMe ? "your" : "their";
  switch (post.kind) {
    case "pr":
      return post.lifts.length > 1 ? `set new PRs on ${listLifts(post.lifts)}` : `set a new PR on ${listLifts(post.lifts)}`;
    case "workouts":
      return post.count === 1 ? `logged ${their} first workout` : `reached ${post.count} workouts`;
    case "week":
      return `hit ${their} weekly goal: ${post.target} ${post.target === 1 ? "day" : "days"} trained`;
    case "iron12":
      if (post.event === "start") return "started Iron 12";
      if (post.event === "finish") return "finished Iron 12";
      return `banked week ${post.week} of Iron 12`;
  }
}

/** "just now", "12m", "3h", "2d". */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

/** Under your own post: "Cheered by Sam", "Cheered by Sam, Alex and 3 others". */
export function cheeredByLabel(post: FeedPost): string | null {
  if (post.cheers === 0) return null;
  const names = post.cheerNames.slice(0, 2);
  const others = post.cheers - names.length;
  if (names.length === 0) return `${post.cheers} ${post.cheers === 1 ? "cheer" : "cheers"}`;
  const shown = names.join(names.length === 2 && others === 0 ? " and " : ", ");
  return others > 0 ? `Cheered by ${shown} and ${others} ${others === 1 ? "other" : "others"}` : `Cheered by ${shown}`;
}
