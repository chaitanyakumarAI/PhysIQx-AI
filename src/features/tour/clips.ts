import type { CastPose } from "./script";

/**
 * Tour video clips (docs/ANIMATION_PROMPTS.md). A pose listed here plays
 * its clip over the still; every other pose keeps the still, so clips can
 * land one at a time. The still stays underneath as the poster: it paints
 * first, covers a failed load, and is all that shows with reduced motion.
 *
 * Files: public/mascots/stage/clips/<speaker>-<expression>.{webm,mp4},
 * 540x720 to match the stage cuts exactly
 * (scripts/encode_mascot_clips.mjs writes both).
 */

export interface ClipSpec {
  /** Idle loops repeat; one-off gestures (Nyra's nod) hold their last frame. */
  loop: boolean;
  /**
   * The still to show under the clip when the clip starts from another
   * pose's frame (Nyra's nod starts from her open-eyed stare). Without it
   * the poster is the pose's own still.
   */
  poster?: `${CastPose["speaker"]}-${string}`;
}

export const TOUR_CLIPS: Partial<Record<`${CastPose["speaker"]}-${string}`, ClipSpec>> = {
  // One entry per encoded clip in public/mascots/stage/clips/. Poses without
  // one keep their still. One-shot clips (e.g. "nyra-nod") use loop: false.
  "kix-default": { loop: true },
  "kix-determined": { loop: true },
  "kix-focus": { loop: true },
  "kix-joy": { loop: true },
  "kix-proud": { loop: true },
  "kix-sheepish": { loop: true },
  "kix-worried": { loop: true },
  "nyra-narrowed": { loop: true },
  "nyra-nod": { loop: false, poster: "nyra-stare" },
  "nyra-stare": { loop: true },
  "nyra-tilt": { loop: true },
};

export interface ClipSources {
  webm: string;
  mp4: string;
  loop: boolean;
  /** Path of the still under the clip, when it isn't the pose's own. */
  poster?: string;
}

export function stageClipFor(pose: CastPose): ClipSources | null {
  const name = `${pose.speaker}-${pose.expression}` as const;
  const spec = TOUR_CLIPS[name];
  if (!spec) return null;
  const base = `/mascots/stage/clips/${name}`;
  return {
    webm: `${base}.webm`,
    mp4: `${base}.mp4`,
    loop: spec.loop,
    poster: spec.poster ? `/mascots/stage/${spec.poster}.webp` : undefined,
  };
}
