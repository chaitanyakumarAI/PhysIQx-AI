"""Extend a 3:4 tour start frame to 9:16 by continuing its flat dark backdrop upward.

Video generators letterbox or zoom a 3:4 frame when asked for 9:16, which moves
the camera. Feeding them a frame that is already 9:16 (character at the
bottom, backdrop above) keeps the framing locked;
scripts/composite_mascot_clip.py then maps the clip back onto the 3:4 still.

  python scripts/pad_start_frame_916.py <out_dir> <pose> [<pose> ...]
  e.g. python scripts/pad_start_frame_916.py out kix-proud nyra-tilt
  out:  <out_dir>/<pose>-916.png (1080x1920)
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

START_FRAMES = Path(__file__).resolve().parent.parent / "design" / "mascots" / "video-start-frames"


def pad(still: np.ndarray) -> np.ndarray:
    h, w = still.shape[:2]
    extra = w * 16 // 9 - h
    top = still[:24].astype(np.float32)
    row = cv2.GaussianBlur(top.mean(axis=0, keepdims=True), (0, 0), sigmaX=40)
    fade = np.linspace(1, 0, extra)[:, None, None]
    backdrop = np.repeat(row, extra, axis=0) * fade + top.mean(axis=(0, 1)) * (1 - fade)
    backdrop += np.random.default_rng(0).normal(0, 1.2, backdrop.shape)  # no banding
    return np.vstack([np.clip(backdrop, 0, 255).astype(np.uint8), still])


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    out_dir = Path(sys.argv[1])
    out_dir.mkdir(parents=True, exist_ok=True)
    for pose in sys.argv[2:]:
        still = cv2.imread(str(START_FRAMES / f"{pose}.png"))
        if still is None:
            print(f"No start frame for {pose}", file=sys.stderr)
            return 1
        cv2.imwrite(str(out_dir / f"{pose}-916.png"), pad(still))
        print(f"{pose} -> {out_dir / f'{pose}-916.png'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
