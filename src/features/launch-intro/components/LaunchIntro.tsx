"use client";

import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { INTRO_ATTR, INTRO_SOURCES, markIntroSeen } from "../introGate";

/** No frames by then (slow network): get out of the athlete's way. */
const START_TIMEOUT_MS = 3500;
/** Failsafe if `ended` never fires. The film is 11.3 s. */
const MAX_RUN_MS = 14_000;
/** The Skip button shows once the film is under way. */
const SKIP_DELAY_MS = 700;
/** Must match the overlay's `duration-[450ms]`. */
const FADE_MS = 450;

type Phase = "off" | "loading" | "playing" | "leaving";

/**
 * The first-launch intro film, full screen over the app. Mounted once in the
 * root layout; it only does anything when the <head> boot script (see
 * introGate.ts) marked this launch as the first. Tap anywhere, Skip, or
 * Esc/Enter skips it; it ends on the end card and fades into the app.
 */
export function LaunchIntro() {
  const [phase, setPhase] = useState<Phase>("off");
  const [skipVisible, setSkipVisible] = useState(false);

  useEffect(() => {
    if (document.documentElement.getAttribute(INTRO_ATTR) === "pending") setPhase("loading");
  }, []);

  const finish = useCallback(() => {
    setPhase((p) => (p === "loading" || p === "playing" ? "leaving" : p));
  }, []);

  useEffect(() => {
    if (phase === "loading") {
      const t = setTimeout(finish, START_TIMEOUT_MS);
      return () => clearTimeout(t);
    }
    if (phase === "playing") {
      markIntroSeen(); // once it has started, it never plays again
      const end = setTimeout(finish, MAX_RUN_MS);
      const skip = setTimeout(() => setSkipVisible(true), SKIP_DELAY_MS);
      return () => {
        clearTimeout(end);
        clearTimeout(skip);
      };
    }
    if (phase === "leaving") {
      markIntroSeen();
      // The overlay is still opaque here, so the cover can go.
      document.documentElement.removeAttribute(INTRO_ATTR);
      const t = setTimeout(() => setPhase("off"), FADE_MS);
      return () => clearTimeout(t);
    }
  }, [phase, finish]);

  useEffect(() => {
    if (phase !== "loading" && phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, finish]);

  if (phase === "off") return null;

  return (
    <div
      onClick={finish}
      className={cn(
        "fixed inset-0 z-[200] bg-background transition-opacity duration-[450ms] ease-out",
        phase === "leaving" ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <video
        autoPlay
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-hidden
        onPlaying={() => setPhase((p) => (p === "loading" ? "playing" : p))}
        onEnded={finish}
        onError={finish}
        // Phones: fill the screen (a sliver of the sides is cropped).
        // Wider screens: the whole frame on the brand background.
        className="size-full select-none object-contain portrait:object-cover"
      >
        <source src={INTRO_SOURCES.webm} type="video/webm" />
        {/* The last source's error is the one that means "nothing playable". */}
        <source src={INTRO_SOURCES.mp4} type="video/mp4" onError={finish} />
      </video>
      <button
        type="button"
        aria-label="Skip intro"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className={cn(
          "absolute right-5 bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] rounded-full",
          "bg-surface/70 px-4 py-2 text-sm font-medium text-foreground-secondary backdrop-blur",
          "transition-opacity duration-300",
          skipVisible && phase === "playing" ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        Skip
      </button>
    </div>
  );
}
