"""Cut the final launch intro, "Out of the Dark" (L4 take 5).

usage (from design/launch): python -I final/cut_intro.py l3 . l3/ss-omni-v1.mp4 <out.mp4>
The source clips live in design/launch/l3/, which is not committed (large).

A   sa-v1    Nyra's reveal and charge, to the leap (frame 84)
S   ss-omni  new shot from frame 84: the paw swipes across the lens and the
             neon claw slashes rip open along the claw path (in-shot)
    post     whip pan: S accelerates out, B decelerates in, same direction,
             cut at peak blur; the slashes stay on the lens and burn out
B   sb-v1    Kix's combo and the orbit behind the bag (to frame 98)
C   sc-v1    cut on action into the final punch (from frame 29); speed ramp:
             fast wind-up, slow motion on the bag burst, the glove rushes the
             lens and ignites into neon wireframe
    post     the exact app icon is match-moved onto C's receding glove (its
             tracked pose), the shapes swap under a glow, it lands with a
             shockwave, then the wordmark rises in; ends on the end card

All retiming uses optical-flow interpolation (no blended ghost frames).
The video generator's visible watermark is removed from every source frame
on load (see unmark), before any move, so shakes and retimes can't smear it.
"""
import os
import sys
from functools import lru_cache

import cv2
import numpy as np

W, H, FPS = 720, 1280, 24
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)


# ---------------------------------------------------------------- watermark

# The generator stamps a semi-transparent white star at the same spot in
# every 720x1280 clip. watermark-alpha.png is its opacity, measured from the
# darkest frames of the Nyra clips (16-bit, top-left at MARK_AT). Reversing
# the blend, (out - a*255) / (1 - a), gives back the picture under it; a
# small median along the star's outline clears the codec's edge residue.
MARK_AT = (1100, 540)
_MARK = cv2.imread(os.path.join(os.path.dirname(os.path.abspath(__file__)), "watermark-alpha.png"),
                   cv2.IMREAD_UNCHANGED).astype(np.float32)[..., None] / 65535
_star = _MARK[..., 0]
_EDGE = (cv2.dilate((_star > 0.01).astype(np.uint8), np.ones((5, 5), np.uint8))
         - cv2.erode((_star > 0.12).astype(np.uint8), np.ones((3, 3), np.uint8))).astype(np.float32)
_EDGE = np.clip(cv2.GaussianBlur(_EDGE, (0, 0), 1.2) * 1.6, 0, 1)[..., None]


def unmark(f):
    """Remove the generator's watermark from a source frame."""
    assert f.shape[:2] == (H, W), f.shape
    y, x = MARK_AT
    h, w = _star.shape
    r = f[y:y + h, x:x + w].astype(np.float32)
    rev = np.clip((r - _MARK * 255) / (1 - _MARK), 0, 255)
    med = cv2.medianBlur(rev.astype(np.uint8), 5).astype(np.float32)
    f = f.copy()
    f[y:y + h, x:x + w] = np.clip(_EDGE * med + (1 - _EDGE) * rev + 0.5, 0, 255).astype(np.uint8)
    return f


# ---------------------------------------------------------------- clips

class Clip:
    """Frames f0..f1 of a clip (uint8) with optical-flow sub-frame sampling."""

    def __init__(self, path, f0=0, f1=10_000):
        cap = cv2.VideoCapture(path)
        self.f0, self.frames = f0, []
        i = 0
        while i <= f1:
            ok, f = cap.read()
            if not ok:
                break
            if i >= f0:
                self.frames.append(unmark(cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA)))
            i += 1
        self.f1 = f0 + len(self.frames) - 1
        self._flow = lru_cache(maxsize=6)(self._flow_uncached)

    def raw(self, i):
        return self.frames[min(max(int(i) - self.f0, 0), len(self.frames) - 1)]

    def _flow_uncached(self, i, j):
        a = cv2.cvtColor(cv2.resize(self.raw(i), (W // 2, H // 2)), cv2.COLOR_BGR2GRAY)
        b = cv2.cvtColor(cv2.resize(self.raw(j), (W // 2, H // 2)), cv2.COLOR_BGR2GRAY)
        return cv2.resize(DIS.calc(a, b, None), (W, H)) * 2.0

    def at(self, x):
        """Frame at (fractional) source position x."""
        x = min(max(x, self.f0), self.f1)
        i = int(np.floor(x))
        t = x - i
        if t < 0.04 or i >= self.f1:
            return self.raw(i).astype(np.float32)
        if t > 0.96:
            return self.raw(i + 1).astype(np.float32)
        fab, fba = self._flow(i, i + 1), self._flow(i + 1, i)
        a = cv2.remap(self.raw(i), XX - t * fab[..., 0], YY - t * fab[..., 1],
                      cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
        b = cv2.remap(self.raw(i + 1), XX - (1 - t) * fba[..., 0], YY - (1 - t) * fba[..., 1],
                      cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT).astype(np.float32)
        return a * (1 - t) + b * t


def ramp(segments):
    """segments: [(src0, src1, speed0, speed1)] -> source positions, one per output frame.
    Speed eases from speed0 to speed1 across each segment."""
    xs = []
    x = segments[0][0]
    for s0, s1, v0, v1 in segments:
        x = max(x, s0)          # carry the sub-frame position across segments
        while x < s1:
            xs.append(x)
            u = (x - s0) / (s1 - s0)
            u = u * u * (3 - 2 * u)
            x += v0 + (v1 - v0) * u
    return xs


def first_at(xs, src):
    return next(k for k, x in enumerate(xs) if x >= src)


class Out:
    """Streams finished frames to the file, keeping a short tail for edits."""

    def __init__(self, path, tail=8):
        self.vw = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*"mp4v"), FPS, (W, H))
        self.buf, self.tail, self.n = [], tail, 0

    def __getitem__(self, k):
        return self.buf[k]

    def __setitem__(self, k, v):
        self.buf[k] = v

    def __len__(self):
        return len(self.buf)

    def append(self, f):
        self.buf.append(f)
        while len(self.buf) > self.tail:
            self._write(self.buf.pop(0))

    def extend(self, fs):
        for f in fs:
            self.append(f)

    def _write(self, f):
        self.vw.write(np.clip(f, 0, 255).astype(np.uint8))
        self.n += 1

    def close(self):
        for f in self.buf:
            self._write(f)
        self.vw.release()


# ---------------------------------------------------------------- looks

def img(path, size=(W, H)):
    return cv2.resize(cv2.imread(path), size, interpolation=cv2.INTER_AREA).astype(np.float32)


def screen(base, layer):
    return 255 - (255 - base) * (255 - np.clip(layer, 0, 255)) / 255


def ease(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def ease_out(t):
    t = min(max(t, 0.0), 1.0)
    return 1 - (1 - t) ** 3


def move(f, dx, dy=0.0, z=1.0, rot=0.0, border=cv2.BORDER_REFLECT):
    M = cv2.getRotationMatrix2D((W / 2, H / 2), rot, z)
    M[0, 2] += dx
    M[1, 2] += dy
    return cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=border)


def zoom_at(f, z, c):
    M = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), 0, z)
    return cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def hblur(f, n):
    n = int(n)
    if n < 2:
        return f
    return cv2.filter2D(f, -1, np.full((1, n), 1.0 / n, np.float32), borderType=cv2.BORDER_REFLECT)


def rgb_split(f, k):
    """Chromatic aberration: red and blue pushed apart by k px (impact frames)."""
    if k < 0.5:
        return f
    out = f.copy()
    out[..., 2] = move(f[..., 2], k, 0, 1 + k / 900)
    out[..., 0] = move(f[..., 0], -k, 0, 1 - k / 900)
    return out


def flash(f, k, tint=(200, 255, 215)):
    """Impact flash: lifts the image toward a pale green-white."""
    return f * (1 - 0.55 * k) + np.array(tint, np.float32) * (0.55 * k) + f * 0.6 * k


def shake_seq(n, amp, freq=0.45, decay=0.55, seed=0):
    """Damped camera shake: [(dx, dy, rot)] per frame."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 2 * np.pi, 3)
    out = []
    for k in range(n):
        e = amp * decay ** k
        out.append((e * np.sin(2 * np.pi * freq * k + ph[0]),
                    0.7 * e * np.sin(2 * np.pi * freq * 1.3 * k + ph[1]),
                    0.04 * e * np.sin(2 * np.pi * freq * 0.8 * k + ph[2])))
    return out


# ---------------------------------------------------------------- slashes

def claw_layer(f):
    """Lift the neon claw marks (+ sparks) off a frame of sa-v1."""
    b, g, r = f[..., 0], f[..., 1], f[..., 2]
    green = np.clip((g - np.maximum(r, b) - 25) / 60, 0, 1)
    orange = np.clip((r - b - 70) / 60, 0, 1) * (r > 150)
    region = cv2.morphologyEx((green > 0.3).astype(np.uint8), cv2.MORPH_CLOSE,
                              cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
    region = cv2.dilate(region, np.ones((3, 3), np.uint8)).astype(np.float32)
    lum = np.clip((np.maximum(np.maximum(r, g), b) - 70) / 80, 0, 1)
    m = np.maximum(np.maximum(green, orange), region * lum)
    m = cv2.GaussianBlur(m, (0, 0), 1.2)
    return f * m[..., None]


# ---------------------------------------------------------------- logo

def glove_pose(f):
    """Centre, moment angle (deg) and sqrt(area) of the brightest green blob."""
    g = f[..., 1].astype(np.float32) - float(np.median(f[..., 1]))
    m = (g > 40).astype(np.uint8)
    m[int(H * 0.9):] = 0
    n, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    k = 1 + int(np.argmax(st[1:, 4]))
    mo = cv2.moments((lbl == k).astype(np.uint8), True)
    c = np.array([mo["m10"] / mo["m00"], mo["m01"] / mo["m00"]])
    ang = 0.5 * np.degrees(np.arctan2(2 * mo["mu11"], mo["mu20"] - mo["mu02"]))
    return c, ang, np.sqrt(mo["m00"])


class Icon:
    """The app icon's glove, rendered from the full-res PNG at any pose."""

    def __init__(self, path):
        hi = cv2.imread(path).astype(np.float32)
        self.bg = hi[8, 8].copy()
        self.layer = np.clip(hi - self.bg, 0, 255)
        self.k = W / hi.shape[1]
        self.base = img(path)
        self.c, self.ang, self.s = glove_pose(self.base)

    def render(self, c, ang, s):
        S = np.array([[self.k, 0, 0], [0, self.k, 0], [0, 0, 1]], np.float64)
        R = np.vstack([cv2.getRotationMatrix2D((float(self.c[0]), float(self.c[1])),
                                               -(ang - self.ang), s / self.s), [0, 0, 1]])
        T = np.array([[1, 0, c[0] - self.c[0]], [0, 1, c[1] - self.c[1]], [0, 0, 1]])
        M = (T @ R @ S)[:2]
        return cv2.warpAffine(self.layer, M, (W, H), flags=cv2.INTER_LINEAR,
                              borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))


def ring(c, r, width, color=(120, 255, 160)):
    m = np.zeros((H, W), np.float32)
    cv2.circle(m, (int(c[0]), int(c[1])), int(r), 1.0, max(1, int(width)), cv2.LINE_AA)
    m = cv2.GaussianBlur(m, (0, 0), 5) * 2.6
    return m[..., None] * np.array(color, np.float32)


# ---------------------------------------------------------------- main

def main():
    d, launch, swipe_path, out = sys.argv[1:5]
    icon = Icon(f"{launch}/launch-start-916.png")
    card = img(f"{d}/end-card-916.png")
    wordmark = np.clip(card - icon.base, 0, 255)
    seq = Out(out)

    # ---- A: reveal (kept), the charge brisker so her action doesn't drag.
    A = Clip(f"{d}/sa-v1.mp4", 0, 86)
    for k, x in enumerate(ramp([(17, 52, 1.6, 1.6), (52, 84, 1.6, 1.25)])):
        seq.append(A.at(x) * ease((k + 1) / 7))   # fade up from black

    # ---- S: the swipe (Omni). Her paw cocks back fast, rakes across in real
    # time, the neon slashes rip open along the claw path in slow motion, then
    # the camera is knocked right and the clock snaps back.
    S = Clip(swipe_path, 0, 72)
    s_pos = ramp([(0, 9, 1.6, 1.6), (9, 14, 1.0, 1.0), (14, 22, 0.5, 0.8), (22, 33, 1.0, 1.9)])
    hit = first_at(s_pos, 14)
    s_frames = []
    for k, x in enumerate(s_pos):
        f = S.at(x)
        j = k - hit
        if 0 <= j < 7:
            dx, dy, rot = shake_seq(7, 18, seed=3)[j]
            f = rgb_split(move(f, dx, dy, 1 + 0.03 * 0.6 ** j, rot), 7 * 0.6 ** j)
        s_frames.append(f)
    # whip out: the last frames accelerate left with growing blur; the
    # slashes are on the lens, so a sharp copy rides on top of the smear
    out_off = [-18, -55, -125, -230]
    out_blur = [10, 32, 75, 140]
    n_out = len(out_off)
    seq.extend(s_frames[:-n_out])
    for f, x, dx, bl in zip(s_frames[-n_out:], s_pos[-n_out:], out_off, out_blur):
        lay = claw_layer(S.raw(int(round(x))).astype(np.float32))
        seq.append(screen(hblur(move(f, dx, border=cv2.BORDER_REPLICATE), bl), lay * 0.9))
    lum_s = float(np.mean(seq[-1]))

    # ---- whip in: B enters moving the same way and decelerates; the
    # slashes stay on the lens, flicker, and burn out over Kix's punches.
    B = Clip(f"{d}/sb-v1.mp4", 0, 99)
    b_pos = ramp([(0, 98, 1.5, 1.5)])
    in_off = [240, 128, 56, 20, 5]
    in_blur = [150, 88, 42, 16, 5]
    b_frames = []
    for k, x in enumerate(b_pos):
        f = B.at(x)
        if k < len(in_off):
            gain = min(1.0, 1 + (lum_s / max(float(np.mean(f)), 1) - 1) * (1 - k / len(in_off)) * 0.5)
            f = hblur(move(f * gain, in_off[k], border=cv2.BORDER_REPLICATE), in_blur[k])
        b_frames.append(f)
    n_hold, n_fade = 7, 13
    for k in range(n_hold + n_fade):
        lay = claw_layer(S.raw(42 + min(k, 14)).astype(np.float32))
        a = 0.8 if k < n_hold else 0.8 * (1 - (k - n_hold + 1) / (n_fade + 1)) ** 1.6
        a *= 1 + 0.12 * np.sin(k * 2.3)
        glow = cv2.GaussianBlur(lay, (0, 0), 9) * 0.35
        b_frames[k] = screen(b_frames[k], (lay + glow) * a)
    del S
    # the punches jolt the camera
    for src_hit in (12, 20, 36, 42, 52):
        h = first_at(b_pos, src_hit)
        for j, (dx, dy, rot) in enumerate(shake_seq(4, 9, seed=src_hit)):
            b_frames[h + j] = move(b_frames[h + j], dx, dy, 1 + 0.02 * 0.5 ** j, rot)
    # punch-in: the camera lunges toward Kix on the last frames, hiding the cut-in
    for j, z in enumerate((1.04, 1.10, 1.19, 1.30)):
        k = len(b_frames) - 4 + j
        f = b_frames[k]
        layers = [zoom_at(f, z * (1 - 0.025 * i), (0.42 * W, 0.42 * H)) for i in range(4)]
        b_frames[k] = sum(layers) / len(layers)
    seq.extend(b_frames)
    del B, b_frames

    # ---- C: cut on action into the final punch, with a speed ramp.
    C = Clip(f"{d}/sc-v1.mp4", 26, 132)
    contact = 39
    c_pos = ramp([(29, contact, 1.3, 1.3),          # wind-up and punch, quick
                  (contact, 54, 0.42, 1.0),         # bag bursts in slow motion
                  (54, 76, 1.0, 1.55),              # glove rushes the lens
                  (76, 90, 1.4, 1.0)])              # neon ignites over the leather
    h = first_at(c_pos, contact)
    for k, x in enumerate(c_pos):
        f = C.at(x)
        j = k - h
        if 0 <= j < 7:
            dx, dy, rot = shake_seq(7, 22, seed=7)[j]
            f = move(f, dx, dy, 1 + 0.035 * 0.6 ** j, rot)
            f = rgb_split(f, 7 * 0.6 ** j)
            if j < 2:
                f = flash(f, [0.4, 0.15][j])
        seq.append(f)

    # ---- logo: match-move the exact icon onto C's receding wireframe glove.
    track = {i: glove_pose(C.raw(i)) for i in range(88, 131)}
    xs = np.array(sorted(track))
    cx = np.array([track[i][0][0] for i in xs])
    cy = np.array([track[i][0][1] for i in xs])
    an = np.array([track[i][1] for i in xs])
    sz = np.array([track[i][2] for i in xs])
    # smooth, then pin the end of the path to the icon's exact pose
    def fit(v, end):
        p = np.polyfit(xs - 88, v, 4)
        return lambda x: float(np.polyval(p, x - 88)) + (end - float(np.polyval(p, 118 - 88))) * ease((x - 94) / 24)
    fx, fy = fit(cx, icon.c[0]), fit(cy, icon.c[1])
    fa, fs = fit(an, icon.ang), fit(sz, icon.s)
    print("track 88:", track[88][0].round(), round(track[88][1], 1), round(track[88][2]),
          "-> icon", icon.c.round(), round(icon.ang, 1), round(icon.s))
    bg = np.ones((H, W, 3), np.float32) * icon.bg
    low_mask = np.clip((YY - 0.69 * H) / (0.03 * H), 0, 1)[..., None]
    l_pos = ramp([(90, 102, 1.0, 1.5), (102, 118.5, 1.5, 0.8)])
    for k, x in enumerate(l_pos):
        g = icon.render((fx(x), fy(x)), fa(x), fs(x))
        syn = screen(bg, g)
        w = ease((x - 89) / 7)                        # sc -> icon over 7 source frames
        glow = 0.55 * np.sin(np.pi * min(max((x - 87) / 11, 0), 1))
        if w < 1:
            cf = C.at(x)
            cf = cf * (1 - low_mask) + bg * low_mask   # sc's own wordmark never shows
            f = cf * (1 - w) + syn * w
        else:
            f = syn
        if glow > 0:
            f = screen(f, cv2.GaussianBlur(g, (0, 0), 12) * glow)
        seq.append(f)
    del C

    # lock-in: glow pulse, a soft shockwave ring and a tiny settle on landing
    base = icon.base
    for k in range(10):
        f = base.copy()
        pulse = (1 - k / 10) ** 2
        f = screen(f, cv2.GaussianBlur(icon.render(icon.c, icon.ang, icon.s), (0, 0), 10) * 1.1 * pulse)
        r = 90 + 300 * ease_out(k / 9)
        f = screen(f, ring(icon.c, r, 7 - 5 * k / 9) * (1 - k / 10) ** 1.5 * 0.45)
        if k < 3:
            f = move(f, 0, [3, -2, 1][k], 1 + [0.012, 0.005, 0.002][k], border=cv2.BORDER_REPLICATE)
        seq.append(f)

    # wordmark rises in; hold on the exact end card
    n_word = 12
    for k in range(n_word):
        t = ease((k + 1) / n_word)
        Mw = np.float32([[1, 0, 0], [0, 1, 16 * (1 - t)]])
        wm = cv2.warpAffine(wordmark, Mw, (W, H), borderMode=cv2.BORDER_CONSTANT)
        seq.append(screen(base, wm * t))
    seq.extend([card] * 20)
    seq.close()
    print(f"{out}: {seq.n} frames, {seq.n / FPS:.2f} s")


if __name__ == "__main__":
    main()
