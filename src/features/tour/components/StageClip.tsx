"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { ClipSources } from "../clips";

/**
 * A muted, inline tour clip layered over its still. Invisible until frames
 * are actually playing, so a slow or failed load shows the still (never a
 * black box); on error it removes itself for the rest of the pose.
 */
export function StageClip({ clip }: { clip: ClipSources }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <video
      autoPlay
      muted
      playsInline
      loop={clip.loop}
      preload="auto"
      disablePictureInPicture
      aria-hidden
      onPlaying={() => setPlaying(true)}
      onError={() => setFailed(true)}
      className={cn(
        "absolute inset-0 size-full select-none object-cover object-bottom transition-opacity duration-200",
        playing ? "opacity-100" : "opacity-0",
      )}
    >
      <source src={clip.webm} type="video/webm" />
      {/* The last source's error is the one that means "nothing playable". */}
      <source src={clip.mp4} type="video/mp4" onError={() => setFailed(true)} />
    </video>
  );
}
