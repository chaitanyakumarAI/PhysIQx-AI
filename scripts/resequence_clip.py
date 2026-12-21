"""Rebuild a tour clip master from frame ranges of itself.

For trimming a moment out of a generated clip, such as a slow blink that
reads as dozing, without generating it again. Ranges are inclusive source
frame numbers, played in order; a range written high-to-low plays in
reverse (a slow head-lower played backwards is a head-raise).

  python scripts/resequence_clip.py <in.mp4> <out.mp4> <ranges> [--loop-xfade N]

  ranges:        e.g. "112-191,0-44" or "18-105,104-60"
  --loop-xfade:  for looping clips. The last N frames cross-fade into the N
                 source frames just before the first range. The loop then
                 runs on into its first frame as the source itself did.

The output is lossless H.264 at the input's size and frame rate; encode it
for the app with scripts/encode_mascot_clips.mjs <folder>. Needs ffmpeg on
PATH, or FFMPEG=/path/to/ffmpeg.
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys

import cv2
import numpy as np


def parse_ranges(spec: str) -> list[int]:
    order: list[int] = []
    for part in spec.split(","):
        a, b = (int(v) for v in part.strip().split("-"))
        order.extend(range(a, b + 1) if a <= b else range(a, b - 1, -1))
    return order


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("src")
    parser.add_argument("out")
    parser.add_argument("ranges")
    parser.add_argument("--loop-xfade", type=int, default=0)
    args = parser.parse_args()

    cap = cv2.VideoCapture(args.src)
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f)
    order = parse_ranges(args.ranges)
    if not frames or max(order) >= len(frames):
        print(f"{args.src}: {len(frames)} frames, ranges reach {max(order)}")
        return 1

    out = [frames[i].astype(np.float32) for i in order]
    n = args.loop_xfade
    if n:
        lead = order[0] - n
        if lead < 0 or n > len(out):
            print(f"--loop-xfade {n} needs {n} source frames before frame {order[0]}")
            return 1
        for k in range(n):
            w = (k + 1) / n
            out[len(out) - n + k] = (1 - w) * out[len(out) - n + k] + w * frames[lead + k].astype(np.float32)

    h, w = frames[0].shape[:2]
    ffmpeg = os.environ.get("FFMPEG", "ffmpeg")
    enc = subprocess.Popen(
        [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
         "-s", f"{w}x{h}", "-r", f"{fps}", "-i", "-", "-c:v", "libx264", "-preset", "veryfast",
         "-qp", "0", "-pix_fmt", "yuv444p", args.out],
        stdin=subprocess.PIPE,
    )
    for f in out:
        enc.stdin.write(np.clip(f + 0.5, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close()
    print(f"{args.out}: {len(out)} frames ({len(out) / fps:.1f} s) from {len(frames)}")
    return enc.wait()


if __name__ == "__main__":
    sys.exit(main())
