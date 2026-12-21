"""Fit a generated mascot clip onto its tour still and encode it for the stage.

Video generators often return 9:16 even when given a 3:4 start frame: they
scale the frame to fill the height and crop the sides, so the clip is zoomed
in and a straight crop would jump when it replaces the still. This script
finds where the start frame sits inside the clip (multi-scale template match),
maps every clip frame back into start-frame coordinates and fills the missing
side strips from the still itself, with a feathered seam. Those strips fall
inside the stage's 14% side fade (`cast-fade`), so the static edges are not
noticeable.

Writes a 3:4 master to design/mascots/clips/<pose>.mp4 with OpenCV (no
bitrate control, so it is large); scripts/encode_mascot_clips.mjs then makes
the small web versions with ffmpeg.

  python scripts/composite_mascot_clip.py <clip.mp4> <pose> [--seconds N] [--loop-blend S]

  pose:  a name from design/mascots/video-start-frames/, e.g. kix-joy
  out:   design/mascots/clips/<pose>.mp4 (1080x1440 master)
  then:  python scripts/remove_clip_watermark.py (if the clip shows the generator's star)
         node scripts/encode_mascot_clips.mjs
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
START_FRAMES = ROOT / "design" / "mascots" / "video-start-frames"
OUT_DIR = ROOT / "design" / "mascots" / "clips"
FEATHER = 24  # px, in start-frame coordinates


def locate(still_gray: np.ndarray, frame_gray: np.ndarray) -> tuple[float, float, float, float]:
    """Scale and top-left offset of the still inside the clip frame."""

    def search(scales: np.ndarray) -> tuple[float, float, int, int]:
        best = (-1.0, 0.0, 0, 0)
        for s in scales:
            scaled = cv2.resize(still_gray, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
            h, w = scaled.shape
            top, left = int(h * 0.15), int(w * 0.25)
            patch = scaled[top : int(h * 0.55), left : int(w * 0.75)]
            if patch.shape[0] >= frame_gray.shape[0] or patch.shape[1] >= frame_gray.shape[1]:
                continue
            _, score, _, (x, y) = cv2.minMaxLoc(cv2.matchTemplate(frame_gray, patch, cv2.TM_CCOEFF_NORMED))
            if score > best[0]:
                best = (score, float(s), x - left, y - top)
        return best

    coarse = search(np.linspace(0.4, 1.4, 51))
    score, s, x, y = search(np.linspace(coarse[1] - 0.02, coarse[1] + 0.02, 21))
    return score, s, float(x), float(y)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("clip", type=Path)
    parser.add_argument("pose")
    parser.add_argument("--seconds", type=float, default=None, help="trim to the first N seconds")
    parser.add_argument(
        "--loop-blend",
        type=float,
        default=0.5,
        help="ease the last S seconds into frame 0 so the loop has no jump (0 = off, e.g. for one-shot clips)",
    )
    parser.add_argument(
        "--from",
        dest="start",
        default=None,
        help="the start frame's pose, when the clip began from another pose's still (Nyra's nod starts from nyra-stare)",
    )
    args = parser.parse_args()

    start = args.start or args.pose
    still_path = START_FRAMES / f"{start}.png"
    if not still_path.exists():
        print(f"No start frame for {start} in {START_FRAMES}", file=sys.stderr)
        return 1
    still = cv2.imread(str(still_path))
    sh, sw = still.shape[:2]

    cap = cv2.VideoCapture(str(args.clip))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    ok, first = cap.read()
    if not ok:
        print(f"Cannot read {args.clip}", file=sys.stderr)
        return 1

    score, s, x0, y0 = locate(cv2.cvtColor(still, cv2.COLOR_BGR2GRAY), cv2.cvtColor(first, cv2.COLOR_BGR2GRAY))
    print(f"{args.pose}: match {score:.3f}, still at scale {s:.3f}, offset ({x0:.0f}, {y0:.0f})")
    if score < 0.95:
        print("  match is weak: is this clip really generated from that start frame?", file=sys.stderr)
        return 1

    # Clip pixel (u, v) -> start-frame pixel ((u - x0) / s, (v - y0) / s).
    warp = np.float32([[1 / s, 0, -x0 / s], [0, 1 / s, -y0 / s]])
    ch, cw = first.shape[:2]
    # Where the clip lands in start-frame coordinates. Only sides it fails to
    # reach get filled from the still (feathered); a side it covers (within a
    # few px, closed by edge replication) stays pure clip, so moving gloves or
    # ears never ghost against the static still.
    left, top = -x0 / s, -y0 / s
    right, bottom = left + cw / s, top + ch / s
    tol = 4
    gaps = {"left": left > tol, "top": top > tol, "right": right < sw - tol, "bottom": bottom < sh - tol}
    print("  sides filled from the still:", [k for k, v in gaps.items() if v] or "none")
    inner = np.ones((ch, cw), np.float32)
    edge = int(FEATHER * s)
    if gaps["left"]:
        inner[:, :edge] = 0
    if gaps["right"]:
        inner[:, -edge:] = 0
    if gaps["top"]:
        inner[:edge, :] = 0
    if gaps["bottom"]:
        inner[-edge:, :] = 0
    mask = cv2.warpAffine(inner, warp, (sw, sh), borderMode=cv2.BORDER_REPLICATE)
    if any(gaps.values()):
        mask = cv2.GaussianBlur(mask, (0, 0), FEATHER / 2)
    mask = mask[..., None]
    base = still.astype(np.float32)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{args.pose}.mp4"
    writer = cv2.VideoWriter(str(out_path), cv2.VideoWriter_fourcc(*"avc1"), fps, (sw, sh))
    if not writer.isOpened():
        print("OpenCV could not open an H.264 writer", file=sys.stderr)
        return 1

    limit = int(args.seconds * fps) if args.seconds else None
    frames: list[np.ndarray] = []
    frame = first
    while ok and (limit is None or len(frames) < limit):
        fitted = cv2.warpAffine(
            frame, warp, (sw, sh), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE
        ).astype(np.float32)
        frames.append(fitted * mask + base * (1 - mask))
        ok, frame = cap.read()

    # Generators rarely land exactly on the first frame; ease the tail into it.
    blend = min(int(args.loop_blend * fps), len(frames) // 4)
    for i in range(blend):
        a = ((i + 1) / (blend + 1)) ** 2
        k = len(frames) - blend + i
        frames[k] = frames[k] * (1 - a) + frames[0] * a

    for out in frames:
        writer.write(np.clip(out, 0, 255).astype(np.uint8))
    writer.release()
    count = len(frames)

    print(f"  wrote {count} frames at {fps:g} fps -> {out_path.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
