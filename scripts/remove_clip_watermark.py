"""Remove the video generator's visible watermark from a tour clip master.

Flow/Veo clips carry a semi-transparent white star in the bottom-right
corner. Its opacity was measured once from the launch intro's dark clips
(design/launch/final/watermark-alpha.png, 16-bit, Flow's 720x1280 scale).
A tour master has been rescaled by the fitting step, so the star is found
again in each clip: a template match on the clip's median frame, then a
sub-pixel refinement of scale and position, then the strength. The blend is
reversed, (out - a*255) / (1 - a), and a small median along the star's
outline clears the codec's edge residue.

  python scripts/remove_clip_watermark.py <master.mp4> <out.mp4>

The output is lossless H.264 at the input's size and frame rate; encode it
for the app with scripts/encode_mascot_clips.mjs <folder>. Needs ffmpeg on
PATH, or FFMPEG=/path/to/ffmpeg.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
MARK = ROOT / "design" / "launch" / "final" / "watermark-alpha.png"
WINDOW = 240  # px around the star that gets processed
MIN_SCORE = 0.6  # template-match score below which there is no star


def load_mark() -> np.ndarray:
    mark = cv2.imread(str(MARK), cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535
    ys, xs = np.nonzero(mark > 0.005)
    return mark[ys.min() - 4 : ys.max() + 5, xs.min() - 4 : xs.max() + 5]


def place(mark: np.ndarray, k: float, cx: float, cy: float) -> np.ndarray:
    """The star's opacity, scaled by k and centred at (cx, cy) in the window."""
    h, w = mark.shape
    m = np.float32([[k, 0, cx - k * (w - 1) / 2], [0, k, cy - k * (h - 1) / 2]])
    return cv2.warpAffine(mark, m, (WINDOW, WINDOW), flags=cv2.INTER_LINEAR)


def highpass(img: np.ndarray, sigma: float = 6) -> np.ndarray:
    return img - cv2.GaussianBlur(img, (0, 0), sigma)


def read_frames(path: str) -> tuple[list[np.ndarray], float]:
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f)
    return frames, fps


def locate(mark: np.ndarray, median: np.ndarray) -> tuple[float, float, float, float]:
    """Score, scale and centre of the star in the bottom-right quarter."""
    h, w = median.shape
    region = highpass(median[h // 2 :, w // 2 :])
    best = (-1.0, 1.0, 0.0, 0.0)
    for k in np.linspace(0.8, 2.0, 61):
        t = cv2.resize(mark, None, fx=k, fy=k, interpolation=cv2.INTER_LINEAR)
        _, score, _, (x, y) = cv2.minMaxLoc(cv2.matchTemplate(region, highpass(t, 6 * k), cv2.TM_CCOEFF_NORMED))
        if score > best[0]:
            best = (score, k, w // 2 + x + t.shape[1] / 2, h // 2 + y + t.shape[0] / 2)
    return best


def reverse(window: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """Undo the blend; alpha is per pixel, the window is grey or BGR."""
    a = alpha[..., None] if window.ndim == alpha.ndim + 1 and window.shape[-1] == 3 else alpha
    return np.clip((window - a * 255) / (1 - a), 0, 255)


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src, out = sys.argv[1], sys.argv[2]
    mark = load_mark()
    frames, fps = read_frames(src)
    if not frames:
        print(f"no frames in {src}")
        return 1
    gray = np.array([cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames[::4]], np.float32)
    median = np.median(gray, axis=0)

    score, k, cx, cy = locate(mark, median)
    if score < MIN_SCORE:
        print(f"{src}: no watermark found (best match {score:.2f})")
        return 1

    # Window around the star, then refine scale and sub-pixel centre so the
    # reversed patch has the least leftover star edge.
    x0 = int(round(cx)) - WINDOW // 2
    y0 = int(round(cy)) - WINDOW // 2
    h, w = median.shape
    x0, y0 = min(max(x0, 0), w - WINDOW), min(max(y0, 0), h - WINDOW)
    patch = median[y0 : y0 + WINDOW, x0 : x0 + WINDOW]
    lx, ly = cx - x0, cy - y0
    zone = cv2.dilate((place(mark, k, lx, ly) > 0.01).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)

    def residue(kk: float, px: float, py: float, gain: float = 1.0) -> float:
        rev = reverse(patch, place(mark, kk, px, py) * gain)
        return float(np.abs(highpass(rev, 3))[zone].mean())

    best = (residue(k, lx, ly), k, lx, ly)
    for step_k, step_p in ((0.02, 1.0), (0.01, 0.5), (0.005, 0.25)):
        _, k0, px0, py0 = best
        for kk in k0 + step_k * np.arange(-3, 4):
            for px in px0 + step_p * np.arange(-2, 3):
                for py in py0 + step_p * np.arange(-2, 3):
                    r = residue(kk, px, py)
                    if r < best[0]:
                        best = (r, kk, px, py)
    _, k, lx, ly = best

    # Strength: the gain whose reversal leaves the star area level with
    # its surroundings, across a sample of frames.
    alpha = place(mark, k, lx, ly)
    inside = alpha > 0.12
    ring = cv2.dilate(inside.astype(np.uint8), np.ones((19, 19), np.uint8)).astype(bool) & ~zone
    samples = gray[:, y0 : y0 + WINDOW, x0 : x0 + WINDOW]

    def level(gain: float) -> float:
        rev = reverse(samples, alpha[None] * gain)
        return float(np.median(rev[:, inside].mean(1) - rev[:, ring].mean(1)))

    gains = np.linspace(0.7, 1.4, 36)
    gain = float(gains[np.argmin([abs(level(g)) for g in gains])])
    alpha = np.clip(alpha * gain, 0, 0.6)

    star = alpha > 0.01
    edge = (cv2.dilate(star.astype(np.uint8), np.ones((5, 5), np.uint8))
            - cv2.erode((alpha > 0.12).astype(np.uint8), np.ones((3, 3), np.uint8))).astype(np.float32)
    edge = np.clip(cv2.GaussianBlur(edge, (0, 0), 1.2 * k) * 1.6, 0, 1)[..., None]
    print(f"{src}: star at ({x0 + lx:.1f}, {y0 + ly:.1f}), scale {k:.3f}, gain {gain:.2f}, "
          f"match {score:.2f}, leftover {level(gain):+.1f}")

    ffmpeg = os.environ.get("FFMPEG", "ffmpeg")
    h, w = frames[0].shape[:2]
    enc = subprocess.Popen(
        [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
         "-s", f"{w}x{h}", "-r", f"{fps}", "-i", "-", "-c:v", "libx264", "-preset", "veryfast",
         "-qp", "0", "-pix_fmt", "yuv444p", out],
        stdin=subprocess.PIPE,
    )
    for f in frames:
        win = f[y0 : y0 + WINDOW, x0 : x0 + WINDOW].astype(np.float32)
        rev = reverse(win, alpha)
        med = cv2.medianBlur(rev.astype(np.uint8), 5).astype(np.float32)
        f = f.copy()
        f[y0 : y0 + WINDOW, x0 : x0 + WINDOW] = np.clip(edge * med + (1 - edge) * rev + 0.5, 0, 255).astype(np.uint8)
        enc.stdin.write(f.tobytes())
    enc.stdin.close()
    return enc.wait()


if __name__ == "__main__":
    sys.exit(main())
