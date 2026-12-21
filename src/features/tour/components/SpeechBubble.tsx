"use client";

import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPEAKERS, type TourLine } from "../script";

/** Tail tip inside its 32×20 box, for the left-leaning (Kix) shape. */
const TAIL_TIP_X = 3;
const TAIL_WIDTH = 32;
/** Keep the tail's base on the bubble's straight bottom edge. */
const TAIL_MIN_LEFT = 18;
/** Calm, decelerating ease for every bubble move. */
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

interface SpeechBubbleProps {
  line: TourLine;
  /** Changes with every line: the new line fades in as it starts typing. */
  cue: string;
  typed: number;
  done: boolean;
  /** The tour's last line: the button becomes the way out. */
  final: boolean;
  step: number;
  steps: number;
  /** Position and width within the stage. */
  left: number;
  width: number;
  /** Where the tail points (the speaker's face), from the bubble's left edge. */
  tipX: number;
  onNext: () => void;
  nextRef: Ref<HTMLButtonElement>;
  reducedMotion: boolean;
}

/**
 * The comic speech bubble (Clash of Clans' tutorial bubbles, in PhysIQx
 * colours): light paper so a character's voice never reads as app UI, a
 * name tag on the speaker's side, and a tail aimed at their face.
 *
 * It behaves like a game dialogue box, not a popup. One bubble stays up for
 * the whole beat. It never scales, so it can't fight the cast's motion:
 * - It fades and rises in once per beat.
 * - On a new line the text types in, and the bubble eases to the new height.
 * - When the speaker changes, the bubble glides across, and the tail and
 *   name tag cross-fade to the new speaker.
 */
export function SpeechBubble({
  line,
  cue,
  typed,
  done,
  final,
  step,
  steps,
  left,
  width,
  tipX,
  onNext,
  nextRef,
  reducedMotion,
}: SpeechBubbleProps) {
  const speaker = SPEAKERS[line.speaker];
  const isKix = line.speaker === "kix";
  const tailLeft = Math.min(
    Math.max((isKix ? tipX - TAIL_TIP_X : tipX - (TAIL_WIDTH - TAIL_TIP_X)), TAIL_MIN_LEFT),
    width - TAIL_WIDTH - TAIL_MIN_LEFT,
  );

  // The paper's height is always pinned to the last measured content
  // height, so a new line can't resize it before the transition runs.
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = contentRef.current;
    if (!node) return;
    setHeight(node.offsetHeight);
    const observer = new ResizeObserver(() => setHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const swap = { duration: reducedMotion ? 0 : 0.22, ease: "easeOut" } as const;

  return (
    <m.div
      initial={{ opacity: 0, x: left, y: reducedMotion ? 0 : 10 }}
      animate={{ opacity: 1, x: left, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : 6, transition: { duration: 0.16, ease: "easeIn" } }}
      transition={{
        default: { duration: reducedMotion ? 0.2 : 0.3, ease: EASE_OUT },
        x: reducedMotion ? { duration: 0 } : { duration: 0.42, ease: EASE_OUT },
      }}
      style={{ width }}
      className="pointer-events-auto relative drop-shadow-[0_18px_28px_rgb(0_0_0/0.75)]"
    >
      <div
        style={{ height: height ?? undefined }}
        className={cn(
          "overflow-hidden rounded-[24px] bg-[#f1f5ef] text-[#0b100d]",
          !reducedMotion && "transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        )}
      >
      <div ref={contentRef} className="px-4 pb-2 pt-5">
        {/* The full line holds the bubble's size so it never grows mid-typing. */}
        <m.p
          key={cue}
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={swap}
          className="relative font-display text-base font-semibold leading-[1.38]"
        >
          <span className="invisible">{line.text}</span>
          <span className="absolute inset-0">
            {line.text.slice(0, typed)}
            {!done && (
              <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.15em] animate-pulse bg-brand-strong" />
            )}
          </span>
        </m.p>

        <div className="mt-1 flex items-center justify-between">
          <div aria-hidden className="flex gap-1">
            {Array.from({ length: steps }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  index === step ? "w-4 bg-brand-strong" : index < step ? "w-1.5 bg-[#0b100d]/35" : "w-1.5 bg-[#0b100d]/12",
                )}
              />
            ))}
          </div>
          {final ? (
            <button
              ref={nextRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onNext();
              }}
              className="my-1 inline-flex min-h-11 items-center gap-1 rounded-full bg-brand px-4 text-sm font-semibold text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 focus-visible:ring-offset-[#f1f5ef]"
            >
              Let&rsquo;s go
              <ChevronRight size={16} aria-hidden />
            </button>
          ) : (
            <button
              ref={nextRef}
              type="button"
              aria-label={done ? "Next" : "Show the whole line"}
              onClick={(event) => {
                event.stopPropagation();
                onNext();
              }}
              className="-mr-1.5 grid size-11 place-items-center rounded-full bg-[#0b100d]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong"
            >
              <m.svg
                aria-hidden
                width="14"
                height="11"
                viewBox="0 0 14 11"
                animate={done && !reducedMotion ? { y: [0, 4, 0] } : { y: 0 }}
                transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                className={cn("text-brand-strong transition-opacity", done ? "opacity-100" : "opacity-30")}
              >
                <path d="M1.5 1.5h11L7 9.5z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </m.svg>
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Name tag and tail belong to the speaker: they cross-fade on a handover. */}
      <AnimatePresence initial={false}>
        <m.span
          key={line.speaker}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={swap}
          className={cn(
            "absolute -top-3.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]",
            isKix ? "left-4 bg-brand text-zinc-950" : "right-4 bg-[#0d0f0e] text-brand ring-1 ring-brand/45",
          )}
        >
          {speaker.name}
          <span className="text-[10px] font-semibold normal-case tracking-normal opacity-75">{speaker.role}</span>
        </m.span>
      </AnimatePresence>

      <AnimatePresence initial={false}>
        <m.svg
          key={line.speaker}
          aria-hidden
          width={TAIL_WIDTH}
          height="20"
          viewBox="0 0 32 20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={swap}
          className={cn("absolute top-full -mt-px text-[#f1f5ef]", !isKix && "-scale-x-100")}
          style={{ left: tailLeft }}
        >
          <path d="M6 0H28Q18 8 3 20Q11 9 6 0Z" fill="currentColor" />
        </m.svg>
      </AnimatePresence>
    </m.div>
  );
}
