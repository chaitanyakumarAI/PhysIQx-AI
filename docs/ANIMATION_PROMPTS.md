# PhysIQx — Tour Animation Prompts

*Written 2026-11-01. Kix and Nyra on the tour stage, as short video clips
instead of still images. Character rules: `docs/MASCOTS.md`. Motion rule:
Kix bounces and reacts; Nyra barely moves — stillness is the pose.*

**Status (2026-12-15):** every pose the tour uses now has a clip (11).
Round 2 below replaced the last five stills; all passed on the first try
(92 credits), and Omni accepted all three Nyra frames. Masters live in
`design/mascots/clips/` (git-ignored).

## N. Nyra v2: new tour clips (2026-12-21)

The owner's review of the round 2 clips: "the present one sucks". Two
complaints led to this round:
- Nyra looks asleep. That came from the round 2 prompts ("one very slow
  blink", "the eyes narrow further", "eyes half closed").
- Even with the closures trimmed out, she barely shows any life.

The owner's brief: "nonchalant kind of character but it should not look
like she is sleeping".

### Plan

- **Read of the character (MASCOTS.md + this conversation).** Nyra is
  still, precise and commanding: a big cat completely at ease and fully
  aware. Movement is small but crisp and always means something:
  - an ear flicks toward a sound;
  - a glance toward Kix (screen left) and back to you;
  - visible breath;
  - one quick blink.
- **Never:** slow blinks, drooping or closing lids, yawning, snarling,
  teeth, pouncing.
- **Poses (from `script.ts`):**

  | Pose | Use | Frames | Loop |
  |---|---|---|---|
  | stare | 5 lines, and her resting look while Kix talks | `nyra-stare` first = last | yes |
  | narrowed | 4 lines | `nyra-narrowed` first = last | yes |
  | tilt | 2 lines | `nyra-tilt` first = last | yes |
  | nod | 1 line (finale) | `nyra-stare` first = last, so no drowsy start; the poster is the stare still too | no, holds the last frame |

- **Model.** Omni 1.2 Flash (24 credits each), 9:16, 8 s, silent. It
  rendered every accepted Nyra clip, and Veo declined her frames. Frames
  are padded to 9:16 (`pad_start_frame_916.py`).
- **Order.** `stare` is the pilot, because it is on screen most of the
  tour. Then narrowed, tilt and nod.
- **Gate per clip:**
  - the eyes never drop below about 85% of the still's open area (iris
    tracking);
  - framing locked (the composite finds the still in every frame);
  - face, ears and scar unchanged; no new elements;
  - the motion is visible at tour size but restrained;
  - the loop seam is invisible.

  A failed clip gets one re-roll at most.
- **After.** `composite_mascot_clip.py` → `remove_clip_watermark.py` →
  `encode_mascot_clips.mjs`. Budget: 96 credits, 192 at worst.

### Draft 1 → review

Draft 1 (stare): "...a calm, confident predator holding a level stare.
The head turns to glance at something off to the left..." Review:
- "Predator" pushes toward menace; use "big cat at ease".
- "Turns" risks a large head move that breaks the locked framing; make it
  "a small turn of the head... only a few degrees".
- Name the eyelids explicitly. Saying "no slow blink" is not enough on its
  own: the model needs "the eyelids never droop".
- For `narrowed`, pin the eye opening to the image ("exactly as narrow as
  in the image, never narrower"). Round 2's "narrow further" led to shut
  eyes.

### Final list (paste each prompt whole; 9:16, 8 s, silent, 1 output)

**N1. `nyra-stare`** — Omni 1.2 Flash — `nyra-stare-916.png` as first and last frame · pilot
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face, ear shape and the thin scar over the right brow exactly as shown. This matte-black panther is wide awake and completely at ease, a calm, confident big cat holding a level stare at the viewer. The bright green eyes stay fully open and alert the whole time, with one quick, natural blink; the eyelids never droop. Small, crisp signs of life: the ears flick and swivel independently; the head makes a small turn of only a few degrees to glance at something off to the left, then comes back to meet the viewer's eyes; the nostrils and chest move with slow, steady breathing; the whiskers twitch. The green glow stays only in the eyes. The mouth stays closed. The last frame matches the first exactly so the clip loops. No text.

**N2. `nyra-narrowed`** — Omni 1.2 Flash — `nyra-narrowed-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face, ear shape and the thin scar over the right brow exactly as shown. This matte-black panther is sizing up the viewer, sharp and fully alert. The eyes keep exactly the focused, narrowed opening shown in the image, keen and calculating, never narrower and never closing; the gaze stays locked on the viewer. The head lowers a fraction and leans in slightly, both ears turn forward, a slow controlled breath moves the nostrils, the whiskers stir, then the head eases back. Minimal, deliberate movement. The green glow stays only in the eyes. The mouth stays closed. The last frame matches the first exactly so the clip loops. No text.

**N3. `nyra-tilt`** — Omni 1.2 Flash — `nyra-tilt-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face, ear shape and the thin scar over the right brow exactly as shown. This matte-black panther considers the viewer with quiet curiosity. The head tilts a few degrees further to the side, one ear rotates toward the viewer, the bright green eyes stay wide open and fixed on the viewer with one quick blink, then the head returns to this position. Visible, steady breathing; the whiskers twitch. The eyelids never droop. The green glow stays only in the eyes. The mouth stays closed. The last frame matches the first exactly so the clip loops. No text.

**N4. `nyra-nod`** — Omni 1.2 Flash — `nyra-stare-916.png` as first and last frame (plays once)
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face, ear shape and the thin scar over the right brow exactly as shown. This matte-black panther meets the viewer's eyes, holds for a beat, then gives one slow, deliberate nod of approval: the head dips down and rises back up. The bright green eyes stay open and on the viewer throughout; they soften only slightly at the bottom of the nod and never close. After the nod the head is level again, and the panther holds the viewer's gaze, calm and proud, to the end. Nothing else moves. The green glow stays only in the eyes. The mouth stays closed. The last frame matches the first exactly. No text.

### Results (2026-12-21): four runs, 96 credits, no re-rolls

Each clip went through `composite_mascot_clip.py` (nod with
`--from nyra-stare`), then `remove_clip_watermark.py`, then
`encode_mascot_clips.mjs`. Everything sits in `design/mascots/clips/`, which
git ignores: the cleaned masters at the top level, the Flow downloads in
`raw-v2/`, the masters before star removal in `with-watermark/`, and
round 2 in `v1/`.

| Clip | Take | Edit | Final |
|---|---|---|---|
| stare | One quick blink, a glance off to the left and back, ears and breath | Dropped frames 32–34, the bottom of the blink, so it reads as quick | 189 fr, 7.9 s loop |
| narrowed | Sharp, focused lean-in; but the lips part between 0.8 and 1.8 s | Kept 2.75–8 s, played from the last frame backward and then forward (`191-66,67-190`): a seamless loop that starts on the poster | 250 fr, 10.4 s loop |
| tilt | Tilt, ear turn, two crisp blinks (4 closed frames each) | None | 192 fr, 8 s loop |
| nod | Level stare, one slow nod with the eyes on the viewer, then level again | Cut the still tail (`0-155`) | 156 fr, 6.5 s, plays once |

- **Gate.** Open-eye area against each still: median 95–106%, or 82% for
  tilt, whose head turns the far eye away. The eyes dip below half only
  during quick blinks. Framing matched about 0.98, and the loop seams are
  about 1 (invisible).
- **In the app.** `TOUR_CLIPS["nyra-nod"].poster` puts the stare still under
  the nod. `CastMember` keys its swap layer by pose, not by image, so the
  stare-to-nod change still cross-fades.
- **Lesson.** A loop does not have to start at the take's first frame:
  playing the clean part back and forth from the last frame keeps a take
  that is good except for one section.

## 0. Round 2 — replace the last five stills (2026-12-15)

### Plan

How often each still is on screen (from `src/features/tour/script.ts`):

| Pose | Lines | Model | First = last frame | Loop |
|---|---|---|---|---|
| kix-joy | 5 | Veo 3.1 Lite (10 cr) | kix-joy-916.png | yes |
| nyra-narrowed | 4 | Omni 1.2 Flash (24 cr) | nyra-narrowed-916.png | yes |
| kix-determined | 2 | Veo 3.1 Lite (10 cr) | kix-determined-916.png | yes |
| nyra-tilt | 2 | Omni 1.2 Flash (24 cr) | nyra-tilt-916.png | yes |
| nyra-nod | 1 (final line) | Omni 1.2 Flash (24 cr) | nyra-nod-916.png | no, holds the last frame |

(`nyra-closed` is not used by the script, so it gets no clip.)

1. **Frames.** Every start frame is padded to 9:16 first
   (`scripts/pad_start_frame_916.py`) and used as both first and last frame,
   so the clip starts and ends on the exact still the tour shows.
2. **Models.** Kix on Veo 3.1 Lite, as the five that passed. Nyra on Omni
   1.2 Flash, the model that rendered `nyra-stare`; Veo declined her frames.
   The prompts stay plain descriptions. If Omni declines a Nyra frame, that
   pose stays a still: no rewording to get past a filter.
3. **Order (pilot first).** nyra-narrowed and kix-joy first, the riskiest
   and the most visible. Review both; then the other three.
4. **Review gate per clip.** Framing locked (still found at the same place in
   every frame), face and ears unchanged, background flat, loop seam below
   normal frame-to-frame motion, nothing new enters the frame. A failed clip
   gets one re-roll at most.
5. **Fit, encode, wire.** `composite_mascot_clip.py` (nyra-nod with
   `--loop-blend 0`), `encode_mascot_clips.mjs`, add to `TOUR_CLIPS`
   (nyra-nod `loop: false`), check in the tour, commit.
6. **Budget.** 92 credits for five clips; 184 at worst with every re-roll.

### Prompt revisions (what changed from the first round, and why)

- Every prompt now says the image is already 9:16 and its framing must not
  change: the raw 3:4 attempt letterboxed and then zoomed.
- "The ears keep their exact shape": Nyra's ears reshaped mid-clip once.
- kix-joy: "the head stays in the same place in the frame" — the bounce
  should read in the shoulders and ears, not move him around the stage.
- kix-determined: the gloves stay together in front of the chest, as in the
  still; "pump of the gloves" risked them separating or morphing.
- nyra-nod: starts and ends on the nod still (head lowered, eyes half
  closed), rises to meet the viewer, then lowers into the nod. That way the
  first frame matches the still on screen and the held last frame is the nod.
- No ownership claims or filter-dodging words in the prompts.

### Final list (paste each prompt whole; 9:16, 8 s, silent, 1 output)

**R1. `kix-joy`** — Veo 3.1 Lite — `kix-joy-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo bounces lightly on its toes like a happy boxer: the shoulders rise and fall twice, the ears perk up, one bright blink, the open smile moves as if chatting. The head stays in the same place in the frame. The neon-green gloves keep a soft steady glow. Smooth, natural motion. The last frame matches the first exactly so the clip loops. No text.

**R2. `nyra-narrowed`** — Omni 1.2 Flash — `nyra-narrowed-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face and thin brow scar exactly as shown. This matte-black panther holds a measuring look: the head does not move, the eyes narrow a touch further very slowly, hold, then ease back. Barely visible breathing, whiskers stir faintly. The ears keep their exact shape. The green eye glow stays steady and only in the eyes. The mouth stays closed. The last frame matches the first exactly so the clip loops. No text.

**R3. `kix-determined`** — Veo 3.1 Lite — `kix-determined-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo leans in slightly with a set jaw, eyes locked on the viewer, gives one firm nod and a small lift of the shoulders, the gloves staying together in front of the chest, then settles back. The neon-green gloves keep a soft steady glow. Strong, controlled motion. The last frame matches the first exactly so the clip loops. No text.

**R4. `nyra-tilt`** — Omni 1.2 Flash — `nyra-tilt-916.png` as first and last frame
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face and thin brow scar exactly as shown. This matte-black panther considers the viewer: the head tilts a few degrees further very slowly, one ear turns toward the viewer, then both return. Barely visible breathing. The ears keep their exact shape. The green eye glow stays steady and only in the eyes. The mouth stays closed. The last frame matches the first exactly so the clip loops. No text.

**R5. `nyra-nod`** — Omni 1.2 Flash — `nyra-nod-916.png` as first and last frame (plays once)
> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background, dark lighting, face and thin brow scar exactly as shown. The matte-black panther starts with the head slightly lowered and the eyes half closed. It slowly raises the head until the eyes meet the viewer, holds for a beat, then gives one slow, deliberate nod of approval, lowering the head again as the eyes ease half closed. Nothing else moves. The ears keep their exact shape. The green eye glow stays only in the eyes. The mouth stays closed. The last frame matches the first exactly. No text.

**Nyra looked asleep (owner, 2026-12-21).** The prompts above asked for "one very slow blink", "the eyes narrow ... further" and "eyes half closed", and the clips delivered long eye closures. They were cut out with `scripts/resequence_clip.py`, with no new generations:
- `nyra-stare`: `112-191,0-44 --loop-xfade 12`; the slow blink is gone.
- `nyra-narrowed`: `140-191,0-27 --loop-xfade 12`; it keeps the squint but never shuts.
- `nyra-nod`: `18-105,104-60`; it rises, nods, comes back up and holds with her eyes on the viewer.

The untrimmed masters are in `design/mascots/clips/untrimmed/`. For any new Nyra prompt: no slow blinks, no closing eyes. Nonchalant is a steady, open-eyed look.

**What worked (Flow, Veo 3.1 Lite, 10 credits/clip):** pad the start frame to
9:16 first (`scripts/pad_start_frame_916.py`), give it as first and last
frame, 9:16, 8 s, silent. Then `scripts/composite_mascot_clip.py <clip> <pose>`
fits it to 3:4 and eases the loop seam; `scripts/encode_mascot_clips.mjs`
(needs ffmpeg) makes the web files. Feeding a raw 3:4 frame makes Flow
letterbox and then zoom, which breaks the locked camera.

## L4. "Out of the Dark": the owner's master prompt, one Omni run (2026-12-16)

> **Final (owner signed off 2026-12-16): take 5.**
> - Files are in `design/launch/final/`:
>   - `physiqx-intro.mp4` (H.264) and `physiqx-intro.webm` (VP9): 720×1280, 24 fps, 11.3 s, silent.
>   - `physiqx-intro-end.png`: the end card, 1080×1920. The video's last frame matches it, so the app can cut straight to it.
>   - `cut_intro.py`: the edit.
> - Raw generations and earlier takes stay in `design/launch/` and are not committed.
> - The generator's corner watermark (the star) is removed from every source frame before the edit (2026-12-21, `unmark` in `cut_intro.py`, using the measured `watermark-alpha.png`). The tour's Nyra clips got the same treatment through `scripts/remove_clip_watermark.py`.
> - Wired into the app 2026-12-21 (`src/features/launch-intro`, served from `public/launch/intro.{webm,mp4}`):
>   - Plays full screen on a device's first launch only; tap, Skip, Esc or Enter skips it. It ends on the end card and fades into the app.
>   - Not shown with reduced motion or Data Saver on, or when the first visit lands on a legal or auth page. Also skipped if no frames arrive within 3.5 s or the video fails.
>   - The decision runs in an inline `<head>` script before the first paint, so the screen underneath never flashes.

The owner wrote a full master prompt ("PhysIQx — OUT OF THE DARK": Nyra
wakes in the dark and attacks the lens, whip pan, Kix's punch combination
with a 360° orbit, the bag ruptures, the glove becomes the icon, then the
wordmark) and asked for one video from it with Omni, in parallel with
Higgsfield, keeping the best result.

- Higgsfield: not run. The connected Higgsfield connector is read-only
  (generation needs Higgsfield's full connector) and the account shows 0
  credits on the free plan.
- Omni 1.2 Flash, 10 s, 9:16, silent, 30 credits. The prompt was sent
  verbatim (flattened to one line) with 4 references: nyra-anchor,
  kix-anchor, k2-final (bag and gym) and `l3/end-card-916.png` (the icon with
  "PhysIQx" in Space Grotesk Bold, rendered from the app's own font). Omni
  can't combine references with a locked last frame, so all 4 went in as
  references.
- Result (`design/launch/intro-out-of-the-dark.{mp4,webm}`, raw take
  `l3/omni-full-v1.mp4`): follows the prompt closely. It has the light
  reveal, the charge with paws at the lens, the whip pan, the punch combo,
  the bag bursting into fragments, the glove turning into the wireframe and
  the correctly spelt wordmark. Deviations: Nyra charges with her mouth open
  and fangs showing (canon says no teeth; the prompt asked for an aggressive
  attack), no 360° orbit, faint sparkle particles on the end card, Flow's ✦
  mark in the corner. Chosen over the L3 cut.

**Take 2 (owner's notes):** Nyra's attack must be fully visible on screen.
The whip pan lands straight on Kix punching the bag hard, sweating, with an
intense expression (no smiling). The camera starts on the bag's right side,
arcs around it to the left side, then pushes in on the final punch that
bursts the bag; the glove becomes the logo. Same 4 references, Omni 10 s.

> PhysIQx — "OUT OF THE DARK" (take 2). Cinematic 3D App Intro | 9:16 Vertical | 10 Seconds | Silent. Create a high-end, photorealistic 3D cinematic action sequence for the PhysIQx app intro, like a premium sports-brand launch film: intense, powerful, fast-paced and polished. CHARACTER AND ASSET CONSISTENCY: Use the attached Nyra, Kix, punching bag and PhysIQx icon-and-wordmark images as exact visual references; do not redesign them. SCENE 1 — NYRA'S ATTACK (0–2.5 s): An almost pitch-black gym, camera extremely low near the floor. Two neon-green eyes emerge from the darkness. A sharp overhead light flickers on, revealing Nyra, the matte-black panther, crouched low in a hunting stance. She explodes toward the camera in two powerful, low bounds; her attack must be clearly visible on screen: we see her full body, her face and eyes, and her front paws reaching straight at the lens. At the moment of impact the camera is knocked into a violent whip-pan to the right with strong motion blur. SCENE 2 — KIX: THE HARD WORK (2.5–7.5 s): The whip-pan lands directly on Kix, the charcoal-grey kangaroo, already in the middle of an intense punching combination on a large black punching bag hanging from a chain. No pause, no introduction: he is working hard. He throws fast, heavy punches; each one makes the bag jolt and swing on its chain. He is drenched in sweat: his fur is damp and glistening, and droplets of sweat fly off his face and arms with every punch. His expression is intense and determined: brow furrowed, eyes narrowed and locked on the bag, jaw clenched, breathing hard. He never smiles or laughs. Camera: it starts on the right side of the bag, exactly where the whip-pan lands, then moves in one smooth continuous arc around the punching bag to its left side, keeping Kix and the bag in frame while he keeps punching. When the camera reaches the left side, it pushes in fast toward Kix as he plants his feet, pulls one glove back and throws one overwhelmingly powerful final punch into the centre of the bag. THE IMPACT: the bag violently bursts at the point of contact; its outer material tears apart in a burst of fabric fragments and dust, and the chain swings. A brief impact shake; Kix's neon-green glove ends extended toward the camera, filling most of the frame. SCENE 3 — THE TRANSFORMATION (7.5–10 s): The camera pushes into the glove until it fills the screen. The green glow intensifies; thin neon-green lines trace across its surface like a digital scan, and the glove turns into a luminous green wireframe while the leather, the fur and the gym dissolve into the dark. The wireframe settles into the exact supplied PhysIQx app icon, floating alone in the centre of a deep black background. The exact PhysIQx wordmark then fades in beneath it. Hold on the finished logo. STYLE: premium cinematic 3D, realistic movement and physics, deep blacks, dramatic directional light, neon-green highlights; black and charcoal palette with vivid PhysIQx green; silent. AVOID: Kix smiling, laughing or grinning; character redesigns; extra characters; duplicate limbs; malformed paws or gloves; random cuts; slow motion; cartoonish effects; sparkles or particles around the final logo; warped logo; misspelled wordmark; extra text.

Take 2 result (30 credits, `design/launch/intro-out-of-the-dark-v2.{mp4,webm}`,
raw `l3/omni-full-v2.mp4`): better than take 1 on every note except the
camera move. Nyra's full leap at the lens is visible, and the whip pan
lands on Kix mid-combo. Kix looks intense (furrowed brow, narrowed eyes, no
grin), with some sweat spray, though his fur doesn't read as drenched. The
bag bursts on the final punch, the glove fills the frame and becomes the
icon, and the wordmark is clean with no sparkles. The camera arc failed: it
starts on the bag's right side but only drifts and never reaches the left.
Proposed fix: force the arc with keyframes, i.e. an Omni first/last-frame
shot from a right-side frame to a left-side frame, spliced in.

**Take 3 (owner's notes):** a cooler Nyra reveal. Nyra attacks the screen
with her paws and the claw marks stay visible on the screen. The hit knocks
the camera sideways onto Kix, who is punching very hard. Camera on Kix:
start as in take 2 (bag's right side), go behind the bag, come out on the
other side, push in to a close-up. The final punch becomes the logo.
Higgsfield could not run in parallel: the connector is read-only and the
account has 0 credits.

Plan: three Omni 1.2 Flash shots (8 s, 24 credits each), cut together.
Prompt-only camera moves failed twice, so shots B and C are locked with
first and last frames.

| Shot | Frames | Content |
|---|---|---|
| A | first `l3/k1-final.jpg` | rim-light reveal, charge, paw swipe leaves claw marks, whip pan |
| B | `l3/kb1-right.jpg` → `l3/kb3-close.jpg` | furious combo; camera right side → behind the bag → other side → close-up |
| C | `l3/kb3-close.jpg` → `l3/end-card-916.jpg` | final punch bursts the bag, glove to lens, wireframe, logo |

Keyframes: `kb1-right` is frame 97 of take 2 (Kix on the bag's right side,
✦ removed, upscaled to 1080×1920). `kb3-close` is Nano Banana 3 option 1
(`kb3-1.png`, references kb1-right and kix-anchor), with the ✦ removed and
then mirrored so the bag sits on the opposite side of frame. That forces
shot B to travel around the bag.

Close-up keyframe prompt (Nano Banana 3, 2 outputs):

> Cinematic 3D CG film still, vertical 9:16, matching image 1's dark gym, lighting, colours and the same black punching bag on its chain. The camera has moved around to the LEFT side of the punching bag and is now close to the kangaroo: a close-up from the chest up, the bag's black leather filling the edge of the frame on one side. The kangaroo is cocking its right glove far back, shoulders twisted, about to throw an all-out final punch into the bag. Furious, intense focus: brow deeply furrowed, eyes narrowed and locked on the bag, jaw clenched, nostrils flared, no smile. Its fur is damp and glistening with sweat, with sweat droplets on its face and flying off its head. Neon-green boxing gloves glowing softly from within. Keep the kangaroo exactly as in the references: charcoal-grey fur, bent ear tip, warm amber eyes, green gloves. No text, no logos, no lens flares.

Shot A (first frame `k1-final.jpg`):

> Cinematic 3D animation, vertical 9:16, no sound. Start from the attached image: a pitch-black gym where only the matte-black panther's green eyes and a faint rim light show. The reveal is slow, cool and menacing: the panther's eyes flare brighter; a thin, cold rim light sweeps slowly from behind her across her outline, tracing her ears, her shoulders and the muscles of her back, while a little haze drifts through the beam; she lowers her head and rolls her shoulders forward, coiled to strike. Then she explodes forward in two low, powerful bounds, leaps straight at the camera and swipes one front paw across the lens: three glowing claw marks tear across the screen, the whole image shakes from the hit, and the camera is knocked into a violent whip-pan to the right with strong motion blur. The whole move is over by the sixth second. Keep the panther exactly as in the image: matte-black coat, luminous green eyes, thin pale scar over the right brow. No text or logos.

Shot B (first `kb1-right.jpg`, last `kb3-close.jpg`):

> Cinematic 3D animation, vertical 9:16, no sound. A charcoal-grey kangaroo in neon-green boxing gloves pounds a heavy black punching bag in a dark gym in a relentless, furious combination: fast, brutally hard hooks and straights, every punch thrown with his full body weight so the bag folds deeply around the glove, jolts violently and swings hard on its chain, with a puff of dust and a spray of sweat at every impact. He is drenched in sweat and breathing hard, brow furrowed, eyes narrowed, jaw clenched; he never smiles. Camera: one continuous move. It starts beside the bag exactly as in the first frame, then travels around BEHIND the punching bag, the bag's black leather sweeping close across the foreground as his punches slam it toward the lens, and emerges on the opposite side of the bag, then pushes in to a chest-up close-up of the kangaroo, ending exactly on the last frame. Keep him exactly as in the images: charcoal-grey fur, bent ear tip, amber eyes, green gloves. No cuts, no slow motion, no text.

Shot C (first `kb3-close.jpg`, last `end-card-916.jpg`):

> Cinematic 3D animation, vertical 9:16, no sound. Start from the close-up in the first frame: the sweating, furious charcoal-grey kangaroo beside the black punching bag. He plants his feet, twists back and throws one overwhelmingly powerful final punch into the bag: the bag violently bursts at the point of impact, its black leather tearing open in a blast of fabric fragments and dust, the chain whipping, with a hard impact shake of the whole image. His neon-green glove follows through straight toward the camera until it fills the frame. The glove's green glow intensifies, thin neon-green lines trace across its surface like a digital scan, and it becomes a luminous green wireframe glove while the leather, the fur and the gym dissolve into darkness. The wireframe settles into the exact PhysIQx app icon centred on a deep black background, and the PhysIQx wordmark fades in beneath it, ending exactly on the last frame; hold on the finished logo. He never smiles. No sparkles or particles around the final logo, no extra text, no slow motion.

Shot A result (`l3/sa-v1.mp4`): passes. Smoky rim-light reveal, the charge,
three glowing green claw marks with sparks across the screen at about 3.8 s,
then the whip pan at about 4.2 s. Nyra bares her fangs mid-charge (as in
take 1). Usable up to about 4.5 s; after that it holds on an empty wall.

Shot B result (`l3/sb-v1.mp4`): passes. The camera goes behind the bag (the
bag fills the foreground at about 2.5–3.5 s), comes out on the other side
and pushes in to the close-up. The punches are steady rather than brutal;
the second half in close-up is light jabbing.

Shot C result (`l3/sc-v1.mp4`): passes. Wind-up, the punch, the bag
bursting at about 2.3 s, the glove to the lens, the wireframe at about
3.2 s, the icon and wordmark by about 4.5 s. The last frame matches the end
card (mean difference 2.5).

Final cut (`design/launch/intro-out-of-the-dark-v3.{mp4,webm}`, 11.7 s,
master `l3/intro-take3-master.mp4`, script `cut_take3.py` in the session
scratchpad):

- A 0.3–3.3 s at 1.5× (reveal), then 3.3–4.58 s at 1×.
- B 0–6.13 s at 1.5×, cut at B frame 147, the closest match to C frame 14.
- C 0.58–4.9 s at 1.6×, 1.3×, 1.1× and 1.15×, easing onto the clean end
  card with a 0.6 s hold.
- A's claw marks (green, orange sparks and white-hot cores) are lifted out
  and screen-blended over B's first 0.75 s, fading out, with a decaying
  horizontal whip blur, so the marks stay on the lens as the pan lands on
  Kix.
- A three-frame shake and 3% zoom bump on five punches that jolt the bag.

Credits: 3 × 24 (Omni) plus one Nano Banana 3 image request.

**Take 4 (owner's notes on take 3):** Nyra's entry is good. The paw mark
isn't convincing, and the transition into Kix can improve. Kix's opening
punches are very good but the end got messy. The change into the logo isn't
convincing, so build intermediate frames to smooth it. The camera move is
exactly what was wanted.

Plan:

| Part | Source | Change |
|---|---|---|
| Nyra reveal | `sa-v1` 0.7 s → frame 84 | kept |
| Paw strike | new Omni shot `sa2-v1`, first frame `a2-start` (= `sa-v1` f84) | the real paw hits the lens; claw gouges composited on the glass (`scratch-2.png`), revealed along the swipe with refraction, shadow, a flash and a camera jolt; they stay on the lens through the whip pan and over Kix, then fade |
| Kix + orbit | `sb-v1` 0 → frame 97 | kept; the flaily close-up jabs are cut |
| Final punch | new Omni shot `sd-v1`, `kd-start` (`sb` f100) → `l1-glove` (`sc` f66) | match cut B f97 → D f70 skips his upright, guard-down stretch; heavy shake when the bag bursts |
| Glove → wireframe | Veo `st1-v1`, `l1-glove` → `l2-half` (new Nano Banana in-between frame) | starts at f24, after a bag scrap falls off; a green impact bloom covers the cut |
| Wireframe → logo | post | the glove alone rotates 24°, scales to 0.49 and dissolves into the exact icon, with a lock-in glow pulse; the wordmark (end card − icon) fades up |

A second Veo clip (`st2-v1`, `l2-half` → `l3-icon`, the icon at 1.5×)
regressed to leather mid-way and isn't used.

Prompts:

> **Paw strike (Omni, first frame `a2-start.jpg`, 8 s):** Cinematic 3D animation, vertical 9:16, no sound. Continue from the attached image without a cut: the matte-black panther is mid-leap toward the camera, both front paws reaching out. Her leap carries her straight into the lens. Within the first two seconds one huge front paw, claws fully extended, fills the frame, slams against the lens and rakes diagonally down across it from the upper right to the lower left; we see the dark pads and the curved claws up close, dragging across the glass. The hit jolts the camera hard and knocks it into a violent whip-pan to the right with heavy horizontal motion blur; after the whip-pan the camera settles on the dark, empty gym for the rest of the clip. Realistic and physical: no glowing effects, no sparks, no slash graphics, no text. Keep the panther exactly as in the image: matte-black coat, green eyes.

> **Final punch (Omni, `kd-start.jpg` → `l1-glove.jpg`, 8 s):** Cinematic 3D animation, vertical 9:16, no sound. The sweating charcoal-grey kangaroo stands beside the black punching bag, gloves up, exactly as in the first frame. No more jabs: he immediately loads up one all-out final punch, dropping his weight, twisting his hips and shoulders and pulling his right glove back, then drives it into the bag with tremendous force. On impact the bag explodes: the black leather rips open around the glove in a blast of torn fragments, stuffing and dust, the chain whips, and the whole image shakes hard. His glove keeps travelling through the burst straight toward the camera while the camera pushes in, until the green glove fills the frame, ending exactly on the last frame. Furious, focused expression, never smiling. Fast, heavy, realistic physics; no slow motion, no extra arms, no text.

> **In-between frame (Nano Banana 3, refs `l1-glove.jpg`, `l3-icon.jpg`):** Cinematic 3D CG film still, vertical 9:16. The green boxing glove from image 1, caught halfway through its transformation into the glowing wireframe glove of image 2. A bright neon-green scan line cuts diagonally across the glove: on one side it is still glossy green leather; on the other side it has become luminous neon-green wireframe and circuit lines, exactly in the style of image 2. The glove is a little smaller than in image 1, has moved toward the centre of the frame and has turned partway toward the upright pose of the glove in image 2. Behind it, the kangaroo, the gym and the flying debris are dissolving into darkness, with only faint traces and a few dim green particles left; the background is almost black, matching image 2. No text, no lens flares.

> **Glove → wireframe (Veo 3.1 Lite, `l1-glove.jpg` → `l2-half.jpg`, 8 s):** Cinematic 3D animation, vertical 9:16, no sound. The green boxing glove that has just burst through the punching bag hangs in the air in front of the camera, as in the first frame. Its green glow intensifies, it turns smoothly upright and drifts toward the centre of the frame, and a bright neon-green scan line begins to sweep diagonally across it: wherever the line passes, the leather turns into luminous neon-green wireframe and circuit lines. At the same time the kangaroo, the gym and the flying debris slowly darken and dissolve into the background. One smooth, continuous motion with a steady camera, ending exactly on the last frame. No cuts, no text.

> **Lens scratches (Nano Banana 3, no refs):** Photorealistic macro photograph, vertical 9:16: three deep, parallel claw scratches gouged diagonally across a sheet of clear glass, running from the upper right down to the lower left through the middle of the frame, as if a big cat raked its claws across a camera lens. Each gouge is a long, tapering groove, chipped and frosted inside, with fine hairline cracks branching from its edges and tiny glass chips along it; the grooves catch a cold white light along one edge, with a faint green tint. Isolated on a pure black background: nothing else in the image, no paw, no animal, no text.

Result: `design/launch/intro-out-of-the-dark-v4.{mp4,webm}`, 14.4 s,
master `l3/intro-take4-master.mp4`, cut script `l3/cut_take4.py`. Ends on
the exact end card (mean difference 2.6). Credits: 24 + 24 (Omni) + 10 + 10
(Veo; the second unused) plus two Nano Banana 3 requests.

**Take 5 (owner's notes on take 4):**
- The neon slashes were better: bring them back.
- No paw pressed flat on the lens: she should attack.
- Nyra's action is too slow.
- The scratches-to-Kix transition can improve.
- Kix's ending isn't smooth, and the change into the logo still isn't good.
- Work like a cinematographer and editor.

Research applied:
- **Whip pan:** both shots move the same direction, with the cut hidden at peak blur. The outgoing shot accelerates out and the incoming one decelerates in. Keep it about 6 frames with matched exposure, and move the picture under the blur rather than blurring a still frame. Film the whip in-camera where possible.
- **Speed ramp:** play the approach in real time, slam into slow motion only at the impact, then release. A shot that never returns to speed is just slow motion.
- **Punch-in cut and masking cut:** the glove covering the lens hides the change of shape.

What was wrong in take 4:
- After the bag burst (sd-v1 100–188) Kix froze with his arm out for about 1.2 s, and the 2.2× blended speed-up juddered.
- The logo morph cross-dissolved two different glove shapes, which read as ghosting.
- Take 3's logo problem had been different: a crossfade from sc-v1's generated wordmark onto the end card.

Key find: sc-v1's wireframe glove settles at the icon's exact pose (angle −53.4° on both, centre (358, 573), scale 296 against 299). So the real icon can be match-moved onto sc's tracked path and swapped in with no shape dissolve.

| Part | Source | Treatment |
|---|---|---|
| Nyra reveal | `sa-v1` 17 → 84 | fade up from black; the charge at 1.6× easing to 1.25× |
| Attack | new Omni shot `ss-omni-v1` (first frame `a2-start`) | paw cocks back at 1.6×, rakes across in real time; the in-shot neon slashes rip open along the claw path at 0.5×; damped shake and colour split; the clock snaps back as the camera is knocked right |
| → Kix | post | whip out (4 frames, accelerating, growing blur) → whip in (5 frames, decelerating); the slashes stay on the lens (lifted from `ss-omni` 42+), flicker and burn out over his first punches |
| Kix + orbit | `sb-v1` 0 → 98 at 1.5× | unchanged edit; optical-flow retime; a 4-frame punch-in hides the cut |
| Final punch | `sc-v1` 29 → 90 | cut on action. Wind-up 1.3×, then flash and shake at contact; burst ramps 0.42 → 1.0×; glove rushes the lens at 1.0 → 1.55×; neon ignition at 1.4 → 1.0× |
| → Logo | post | the exact icon is rendered at sc's tracked pose (polynomial-smoothed, pinned to the icon pose) and swapped in over 7 frames under a glow, with sc's own wordmark masked. It lands with an ease-out, then a glow pulse, a soft shockwave ring and a tiny settle. The real wordmark rises in; hold on the end card. |

Every retime uses optical-flow interpolation (DIS), so there are no blended ghost frames. A per-frame motion scan finds no stutters.

> **Swipe (Omni 1.2 Flash, first frame `a2-start.jpg`, 8 s):** Cinematic 3D animation, vertical 9:16, no sound. Continue from the attached image without a cut: the matte-black panther is mid-leap toward the camera, both front paws reaching out. Within the first second she attacks: she whips one front paw in a fast, wide diagonal swipe across the frame, from the upper right corner down to the lower left corner, claws fully extended, like a big cat slashing at prey. The swipe is violent and quick, a fraction of a second: the paw sweeps past the camera as a motion-blurred streak with the claws leading and exits the frame at the lower left, while her snarling face stays visible behind it. Exactly where her claws pass, three glowing neon-green slash marks tear open across the screen, burning bright with a burst of orange sparks. The force of the blow knocks the camera into a violent whip-pan to the right with heavy horizontal motion blur; the neon slash marks stay on the screen during the whip-pan, and the camera settles on the dark, empty gym. Real-time speed, fast and aggressive, no slow motion. Keep the panther exactly as in the image: matte-black coat, green eyes. No text.

The same prompt was also run on Veo 3.1 Lite, with "no glowing effects, no sparks" and without the slash sentence, as a clean plate (`ss-veo-v1`). It is rejected: the swipe is slow, has a white blade-like streak, and she runs off.

Result: `design/launch/intro-out-of-the-dark-v5.{mp4,webm}`, 11.3 s, master
`l3/intro-take5-master.mp4`, cut script `l3/cut_take5.py`. Ends on the
exact end card (mean difference 2.6). Credits: 24 (Omni) + 10 (Veo, unused).

## L3. Launch intro — the owner's sequence (2026-12-16)

Owner's idea: a dark room with only Nyra, who charges at the camera; the
camera shifts; Kix kicks a punching bag while the camera circles it 360°;
the logo comes out of Kix's glove. (L2 take 2 passed and is kept as a
quieter fallback.)

### Plan: three shots, cut together (~7 s)

| Shot | Beat | Keyframe (Nano Banana) | Video model | Use |
|---|---|---|---|---|
| S1 | Nyra alone in the dark, charges the camera, camera whips aside | Nyra crouched low, head-on, eyes only | Omni 1.2 Flash, first frame only (Veo declines Nyra) | ~2.5 s |
| S2 | Kix's two-footed kangaroo kick into a heavy bag, camera orbits 360° | Kix full body beside a hanging bag | Veo 3.1 Lite, first frame only | ~3 s |
| S3 | Push into Kix's glove; it turns into the wireframe hologram = the app icon | Close-up of the glove at the icon's angle | Veo 3.1 Lite, first = glove, last = `launch-start-916.png` | ~2 s |

The whip pan ending S1 is the cut into S2; S3 lands on the exact icon frame
so the app can fade in the wordmark and then Home. One shot at a time, each
reviewed; one re-roll per shot at most.

Canon note: the canon says Nyra never pounces. The owner asked for the
charge, so it stays, but as a silent, mouth-closed rush led by the eyes:
no teeth, no snarl, no claws at the lens. The kangaroo kick (sitting back
on the tail, both feet) is Kix's signature move, not violence: it lands on
the bag.

### Draft 1 (as a single prompt)

> 3D animation: a black panther attacks the camera roaring in a dark room, then the camera spins around a kangaroo kicking a punching bag 360 degrees, then the PhysIQx logo comes out of the kangaroo's glove.

### Review of draft 1

- Three scenes in one 8 s generation: the model would rush or merge them,
  and both characters would drift off-model through the orbit.
- "Attacks… roaring": teeth and a roar read as a horror opener and break
  Nyra's canon; a silent charge is scarier and stays in character.
- "Kicking" without anatomy: models give kangaroos human kicks; the real
  move is sitting back on the tail and striking with both feet.
- "360 degrees" without pace or height: orbits drift up and down and never
  close; give the circle a duration and a fixed height.
- "The PhysIQx logo": models garble text. The logo is the glove icon; the
  shot ends on the real icon frame and the app draws the wordmark.

### Keyframe prompts (Nano Banana 3, 9:16, 2 outputs each)

**K1 (ref: nyra-anchor)**
> Cinematic 3D CG film still, vertical 9:16. The matte-black panther from the reference image, crouched low on all four legs in the middle of a pitch-dark empty gym floor, facing the camera head-on from a few metres away, head low and shoulders high, completely still, about to move. Almost total darkness: only the two luminous green eyes and a faint cool rim light along the top of the head and shoulders. Mouth closed. Thin pale scar over the right brow. Camera low, near floor level. No other characters, no text, no logos, no lens flares.

**K2 (ref: kix-anchor)**
> Cinematic 3D CG film still, vertical 9:16. The charcoal-grey kangaroo from the reference image, full body, standing on its long feet in a dark gym beside a heavy black leather punching bag that hangs from a chain, in a relaxed boxer's stance, focused on the bag. Bent ear tip, warm amber eyes, neon-green boxing gloves glowing softly from within, matching green tape around the ankles, thick tail resting on the floor. The glove light falls on the bag and the floor; the rest of the gym fades to near-black. Camera at waist height, three-quarter view, the kangaroo and the whole bag in frame. No other characters, no text, no logos, no lens flares.

**K3 (refs: kix-anchor, launch-start-916)**
> Cinematic 3D CG film still, vertical 9:16. Extreme close-up of the kangaroo's right neon-green boxing glove from the first reference image, glowing softly from within, raised in front of a near-black background, the charcoal-grey fur of the forearm visible at the cuff. The glove is at the same angle and position as the wireframe glove in the second reference image: tilted, fist pointing up and to the right, centred in the frame. Shallow depth of field. No text, no logos, no lens flares.

### Video prompts

**S1 (Omni 1.2 Flash, first frame K1, 8 s, silent)**
> Cinematic 3D animation, vertical 9:16, no sound. Start from the attached image: a pitch-dark gym where only the matte-black panther's green eyes and a faint rim light show. For one second the panther holds perfectly still, eyes locked on the camera. Then it springs forward and charges straight at the camera in two powerful, low bounds, fast and silent, mouth closed, the green eyes leading. Just before it reaches the lens, the camera whips sideways to the right in a fast blurred pan and the panther passes out of frame. The whole move is over by the fifth second. Keep the panther exactly as in the image: matte-black coat, luminous green eyes as its only light, thin pale scar over the right brow. No teeth, no snarl, no roar, no claws toward the lens. The darkness stays dark; no lens flares, sparks, particles, text or logos.

**S2 (Veo 3.1 Lite, first frame K2, 8 s, silent)**
> Cinematic 3D animation, vertical 9:16, no sound. Start from the attached image. The camera makes one smooth, continuous 360-degree orbit around the hanging punching bag and the kangaroo, at the same height the whole time, completing the full circle in about five seconds. During the orbit the kangaroo sits back on its thick tail, lifts both long feet and drives a powerful two-footed kangaroo kick into the heavy bag; the bag swings hard on its chain and the kangaroo lands back in its boxer's stance, gloves up, focused. The neon-green gloves glow from within and their light slides across the bag and the floor as the camera circles. Keep the kangaroo exactly as in the image from every angle: charcoal-grey fur, bent ear tip, amber eyes, green gloves and green ankle tape, two arms and two legs. The gym stays dark; no lens flares, sparks, particles, text or logos.

**S3 (Veo 3.1 Lite, first frame K3, last frame launch-start-916, 8 s, silent)**
> Cinematic 3D animation, vertical 9:16, no sound. The first frame is a close-up of the kangaroo's neon-green boxing glove; the last frame is the app icon, a holographic green wireframe boxing glove on a near-black background. The camera pushes slowly into the glove. Its glow grows, and thin bright-green lines trace across the leather until the whole glove becomes the glowing wireframe hologram; the real glove and the fur fade into the darkness, leaving only the hologram glove floating in the centre, which settles into the exact position, size and angle of the last frame and holds still. All motion is finished by the fifth second. No text, letters, particles, sparks or lens flares.

### Takes and reviews

- Keyframes: K1 option 1 (darker, scar on the right brow), K2 option 1
  (whole bag in frame), K3 option 1. Flow's ✦ mark was inpainted out of
  each keyframe and K2's gym edges were darkened toward the S1 room before
  upload (`design/launch/l3/k*-final`).
- S1 take 1 (Omni, 24): pass. Still for 1 s, charge, the face fills the
  frame at about 3.5 s with the mouth closed, whip pan at about 4 s; after
  4.2 s it settles on a lit empty gym, which is cut. Use 0.5–4.1 s.
- S2 take 1 (Veo Lite, 10): fail. A good one-leg kick into the bag at about
  2.5 s, but no orbit, and the green glow floods the scene by the end. One
  re-roll on Omni with the orbit stated first.
- S3: the keyframe is bigger than the icon, so the move is a pull-back, not
  a push-in (prompt fixed).

- S2 take 2 (Omni, 24): kept. A fast kick into the bag in the first
  second, then the camera swings around behind Kix and back to the front
  (about 150°, not a full 360°: full orbits from one frame are the models'
  weak spot); ends square to camera, gloves up.
- S3 take 1 (Veo Lite, 10): pass. The glove lights up, wireframe lines
  trace it, it collapses to a spark (~0.3 s of black), the icon glove forms
  and settles on the icon frame.
- Final cut (`design/launch/intro-kix-nyra.{mp4,webm}`, 10.6 s, 720×1280,
  silent): S1 0.7–4.05 s at 1.15×, hard cut on the whip pan to S2
  0.15–6.2 s at 1.6×, hard cut to S3 0.8–4.9 s at 1.3×, eased onto the exact
  icon frame and held 0.5 s. Cut script: `cut_intro.py` (scratchpad).
  Flow's small ✦ mark is still in the bottom-right corner of the video shots.
- Credits for L2 + L3: 24 + 24 (L2) + 24 + 10 + 24 + 10 (L3) = 116.

**S2 take 2 (Omni 1.2 Flash, first frame K2)**
> Cinematic 3D animation, vertical 9:16, no sound. Orbit shot: the camera travels in one full 360-degree circle around the kangaroo and the hanging punching bag, at waist height, keeping both in the centre of the frame; over the shot we see them from the front, the side, from behind, the other side and back to the front. The circle is smooth, continuous and finished by the seventh second. At the start the kangaroo leans back on its thick tail and drives a powerful kick into the heavy bag with both feet; the bag swings hard on its chain while the camera keeps circling, and the kangaroo lands back in its boxer's stance, gloves up, focused. Keep the kangaroo exactly as in the attached first frame from every angle: charcoal-grey fur, bent ear tip, amber eyes, neon-green gloves and green ankle tape, two arms and two legs. The gloves glow softly, and their light stays on the gloves and the bag; it never fills the room. The gym stays dark; no lens flares, sparks, particles, text or logos.

**S3 (Veo 3.1 Lite, first K3, last `launch-start-916.png`), as sent**
> Cinematic 3D animation, vertical 9:16, no sound. The first frame is a close-up of the kangaroo's neon-green boxing glove; the last frame is the app icon, a holographic green wireframe boxing glove floating on a near-black background. The glove's inner glow grows brighter, and thin bright-green lines trace across the leather like a wireframe until the whole glove becomes the glowing hologram; the leather and the fur fade into the darkness. At the same time the glove floats back, shrinks and tilts until it settles into the exact position, size and angle of the last frame, and holds still. All motion is finished by the fifth second. No text, letters, particles, sparks or lens flares.

## L2. Launch intro with Kix and Nyra — "Lights on" (2026-12-16)

The owner rejected the glove-only power-on (L, below) and asked for a 3D
intro with both mascots that suits the app as a whole.

### Concept

PhysIQx is a dark, quiet gym where the green light means effort. The intro
is that idea in four seconds, told with the canon (`docs/MASCOTS.md`):

1. Total darkness. Two green points are already there: Nyra's eyes. The
   standard is always watching, before you arrive.
2. Kix's gloves light up from within. Kix steps forward into that light and
   lifts the gloves into a relaxed guard, warm half-smile at the viewer.
   The effort arrives, and it is on your side.
3. The glow spreads across the floor and reveals Nyra, seated, perfectly
   still, turning a level gaze to the viewer.
4. Hold on the two-shot. The top third stays dark so the app can fade in
   the wordmark, then into Home.

Rules it keeps: one light source each (Kix's gloves, Nyra's eyes), the air
stays dark, no lens flares; restrained motion; Nyra never pounces or shows
teeth; no gendered pronouns. Her slow nod is NOT used: it is the rarest
asset in the brand and stays the payoff at the end of the tour.

"3D" here means cinematic CG in the existing canon (photoreal fur, film
lighting) with a real camera move, a slow push-in, so the space reads as
depth rather than a flat card.

### Production

1. **Hero frame (image, Nano Banana in Flow, 9:16):** both anchors attached
   as references. This is the last frame of the video and the frame the app
   holds before fading to Home. Reviewed against canon before any video run.
2. **Start frame (made locally, not generated):** the hero frame scaled to
   ~88% (so the camera can push in) and blacked out to `#0a0d0b`, keeping
   only Nyra's eyes. Same scene, lights off, so the model only has to turn
   the lights on.
3. **Video (Omni 1.2 Flash, 9:16, 8 s, silent):** first = start frame,
   last = hero frame. Omni, because Veo declined Nyra's frames; no
   rewording past a filter. Trim to the motion (~4–5 s).

### Draft 1 (video)

> 3D animation of a kangaroo boxer and a black panther in a gym, epic intro, dramatic lighting, the kangaroo punches and the panther roars, camera flies around them, glowing green energy, logo at the end.

### Review of draft 1

- "Epic", "punches", "roars": against both characters. Kix is never
  aggressive; Nyra never performs. It would read as a fight-game trailer,
  not a training app that is on your side.
- "Camera flies around": an orbit cannot end on a fixed hero frame and
  makes the models redraw the characters from new angles, where identity
  drifts (bent ear, scar).
- "Glowing green energy": the canon says the glow is physical, from the
  gloves and the eyes only; energy effects become sparks and haze.
- "Logo at the end": models garble text; the app draws the wordmark.
- No reference to the canon details, no timing, no ending pose.

### Final prompt — hero frame (Nano Banana, 9:16, 2 outputs)

> Cinematic 3D CG film still, vertical 9:16. Use the two attached reference images for the characters and match them exactly: image 1 is the charcoal-grey kangaroo with the permanently bent left ear tip, warm amber eyes and neon-green boxing gloves; image 2 is the matte-black panther with luminous green eyes and a thin pale scar over the right brow. Scene: an empty boxing gym at night, almost completely dark, the background fading to near-black, no windows, no signs, no text. The kangaroo stands in the left foreground, seen from the waist up, gloves raised in a relaxed guard, a warm open half-smile, looking straight at the viewer; the green gloves glow softly from within and their light gently touches the fur of the chest and the floor. The panther sits upright on all fours on a low dark platform in the right background, calm and perfectly still, level stare straight at the viewer; its eyes are its only light. Camera at chest height, shallow depth of field, soft rim light, muted palette where green is the only colour. The top third of the frame is dark and empty. No other characters, no props, no text, no logos, no lens flares.

### Final prompt — video (Omni 1.2 Flash, 9:16, 8 s, silent; first = lights-off frame, last = hero frame)

> Cinematic 3D animation, vertical 9:16, no sound. The first frame is a dark gym where only the panther's two green eyes are visible; the last frame is the hero shot of the kangaroo and the panther. The camera pushes in slowly and smoothly toward the two characters for the whole move. The panther's green eyes stay open and steady in the dark. After a short beat, the kangaroo's neon-green gloves light up from within, softly at first, revealing the kangaroo stepping forward into the light and lifting the gloves into a relaxed guard; it touches the gloves together once and gives the viewer a warm half-smile. As the glove light spreads gently across the floor, the seated panther becomes visible, perfectly still, and turns a level gaze to the viewer. All motion is finished by the sixth second and the final pose is held. Keep both characters exactly as in the last frame: the kangaroo's bent left ear tip, amber eyes and green gloves; the panther's matte-black coat, green eyes and thin scar over the right brow. The panther does not pounce, snarl or show teeth. The light is soft and physical: no lens flares, sparks, particles, haze, text or logos.

### Take 1 review (Omni, 24 credits)

Hero frame B chosen over A: A shows Kix's teeth (canon: never) and a smaller
Nyra; B has the closed warm half-smile. Take 1 kept the structure (dark,
eyes, lights up, push-in, lands on the hero frame at ~6 s) but failed two
gates: the glove tap at ~3 s set off a large green bloom that washed over
Nyra and made her briefly translucent, and Kix barely moves. Cause: "the
glove light spreads across the floor" invited a light wave toward her.

### Video prompt, take 2 (changes: light stays on Kix, Nyra stays solid, a bit more life in Kix)

> Cinematic 3D animation, vertical 9:16, no sound. The first frame is a dark gym where only the panther's two green eyes are visible; the last frame is the hero shot of the kangaroo and the panther. The camera pushes in slowly and smoothly toward the two characters for the whole move. The panther's green eyes stay open and steady in the dark. After a short beat, the kangaroo's neon-green gloves light up from within, softly at first, and their light reveals the kangaroo: it rolls its shoulders, bounces once lightly on its feet with its ears perking up, lifts the gloves into a relaxed guard, touches them together once and gives the viewer a warm half-smile. The green light stays on the gloves and on the kangaroo's own chest and face; it never spreads across the room. A dim cool light from above slowly reveals the seated panther, which stays solid, fully opaque and perfectly still and turns a level gaze to the viewer. All motion is finished by the sixth second and the final pose is held. Keep both characters exactly as in the last frame: the kangaroo's bent ear tip, amber eyes and green gloves; the panther's matte-black coat, green eyes and thin scar over the right brow. The panther does not pounce, snarl or show teeth. No glow, bloom or haze in the air, no lens flares, sparks, particles, text or logos.

### Review gates

- Hero frame: both characters match the anchors (Kix's bent left ear,
  amber eyes, gloves the only green on Kix; Nyra matte black, green only in
  the eyes, scar over the right brow), anatomy correct, top third dark, no
  text. Reject and re-roll once otherwise.
- Video: identities hold through the move, no extra limbs or morphing,
  Nyra stays still, the ending lands on the hero frame, light stays
  physical, the motion is done early enough to trim to ~4–5 s.

## L. Launch animation (2026-12-15) — rejected by the owner 2026-12-16

### Concept

A "power-on" of the app icon's holographic glove, shown on a cold start only.
It must hand off without a jump at both ends: the phone's own splash shows
the icon on `#0a0d0b`, so the clip starts on the glove at rest on that exact
colour, and ends on the same frame so the app can fade into Home. No
mascots (they stay in the tour and celebrations), no text in the video (the
wordmark, if any, is drawn by the app, where it stays sharp), silent.
Target length in the app: about 1.6–2 s, skippable, skipped entirely with
reduced motion. Veo makes 8 s, so the motion is placed early and the clip is
trimmed or sped up afterwards.

Start frame: `launch-start-916.png`, 1080×1920, the glove from
`public/icon-1024.png` screen-blended onto `#0a0d0b` with its glow feathered
so the icon's haze leaves no edge (`scratchpad` script, see commit notes).

### Draft 1

> A neon green holographic boxing glove appears on a black background with a cool glowing energy effect and particles, cinematic logo reveal.

### Review of draft 1

- "Appears" and "logo reveal" invite a fly-in, zoom or camera move; the clip
  must start and end on the splash frame, so the camera has to be locked.
- "Particles" and "energy" are the usual way a model fills the frame with
  sparks and smoke; those would read as noise at phone size and never settle
  back to the exact start frame.
- "Cinematic" adds lens flares, depth of field and grading, which would
  shift the background off `#0a0d0b`.
- No timing: the motion would spread over all 8 s, too slow once trimmed.
- Nothing protects the glove design; video models redraw wireframe detail.
- "Logo reveal" also risks invented text.

### Final prompt (Veo 3.1 Lite, 9:16, 8 s, silent, same image as first and last frame)

> Animate this exact image with a locked-off camera: no zoom, pan, crop or cut. The image is already 9:16; keep its framing exactly. Keep the flat near-black background colour and the exact design of the neon-green wireframe boxing glove. The glove powers on: a thin bright-green scan line sweeps once from the top of the glove to the bottom, making each wireframe line flare brighter as it passes; then the whole glove pulses brighter once and a single soft ring of green light ripples outward from it and fades out before reaching the edges of the frame. All of this happens in the first three seconds. Then the glow eases back to exactly the starting brightness and everything holds perfectly still. The glove itself does not move, rotate or change shape. No particles, sparks, smoke, lens flares, text or logos. The last frame matches the first exactly.

### Review gate

Framing locked (glove found at the same place in every frame), glove design
intact, background stays flat `#0a0d0b`, the scan and pulse read clearly at
phone size, nothing new enters the frame, last frame matches the first.
One re-roll at most.

## 1. How to run these

**Use a tool with image-to-video and start + end frames** (first frame / last
frame). Give each clip the same image for both, so it loops without a jump.

**Upload the start frame named on each clip**, from
`design/mascots/video-start-frames/` (1080 × 1440 PNG).

| Setting | Value |
|---|---|
| Aspect ratio | 3:4 (if unavailable: 9:16, and keep the character centred) |
| Length | Kix 4 s, Nyra 6 s (or the tool's closest option) |
| Resolution | 720p or higher, highest quality |
| Format | MP4, no audio |
| Camera | Static / locked, if the tool has a setting for it |

**Negative prompt** (if the tool takes one):

> camera movement, zoom, pan, cut, scene change, background change, new
> objects, extra limbs, extra fingers, face morphing, changing eye colour,
> bared teeth, fangs, halo, lens flare, flicker, text, watermark, logo

**Pilot first:** make clips 1 and 8. Check the face stays the same, the loop
doesn't jump, and the background stays flat. Only then make the rest.

**Hand-off:** drop the MP4s in a folder, named as below. Claude trims,
compresses and wires them in. The app keeps the still image for first paint
and for people with reduced motion switched on.

---

## 2. Tour clips (Part A — replaces every still in the tour)

Each prompt is complete: paste it whole.

### Kix

**1. `kix-joy`** — start and end frame: `kix-joy.png` · pilot
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo bounces lightly on the toes like a boxer, shoulders rising and falling twice, ears perking up, one bright blink, the open smile moving gently as if chatting happily. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Natural weight, smooth motion. The last frame matches the first exactly so the clip loops. No text.

**2. `kix-default`** — `kix-default.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo stands relaxed in a boxer's easy sway, breathing slowly, with one natural blink and one small ear flick. The calm half-smile holds. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Subtle, natural motion. The last frame matches the first exactly so the clip loops. No text.

**3. `kix-determined`** — `kix-determined.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo leans in slightly with a set jaw, eyes locked on the viewer, gives one firm nod and a small pump of the shoulders and gloves, then settles back. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Strong, controlled motion. The last frame matches the first exactly so the clip loops. No text.

**4. `kix-proud`** — `kix-proud.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo takes one slow, satisfied breath: the chest lifts, the chin rises slightly, a small proud smile, one slow blink, then settles back. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Warm, unhurried motion. The last frame matches the first exactly so the clip loops. No text.

**5. `kix-focus`** — `kix-focus.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo concentrates: the head tilts very slightly, the eyes glance to one side as if reading something and return to the viewer, one small ear twitch, steady breathing. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Subtle, natural motion. The last frame matches the first exactly so the clip loops. No text.

**6. `kix-sheepish`** — `kix-sheepish.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo gives a small awkward shrug: shoulders lift, eyes glance away and come back, a slightly embarrassed smile, one ear dips and recovers, then the shoulders relax. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Light, comic timing. The last frame matches the first exactly so the clip loops. No text.

**7. `kix-worried`** — `kix-worried.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo looks unsure: the eyes dart to one side and back, a small swallow, the ears fold back a little and return, shoulders tense then loosen. The neon-green gloves keep a soft steady glow that lightly touches the nearby fur. Quick, small motions. The last frame matches the first exactly so the clip loops. No text.

### Nyra

**8. `nyra-stare`** — `nyra-stare.png` · pilot
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, dark lighting, face and thin brow scar exactly as shown. This matte-black panther stays almost perfectly still, stillness is the performance: barely visible slow breathing, one very slow blink, the whiskers stir faintly. The green eye glow stays steady and stays only in the eyes. The mouth stays closed and neutral. The last frame matches the first exactly so the clip loops. No text.

**9. `nyra-narrowed`** — `nyra-narrowed.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, dark lighting, face and thin brow scar exactly as shown. This matte-black panther holds a measuring look: the head does not move, the eyes narrow a touch further very slowly, hold, then ease back. Barely visible breathing. The green eye glow stays steady and stays only in the eyes. The mouth stays closed and neutral. The last frame matches the first exactly so the clip loops. No text.

**10. `nyra-tilt`** — `nyra-tilt.png`
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, dark lighting, face and thin brow scar exactly as shown. This matte-black panther considers the viewer: the head tilts a few degrees further very slowly, one ear turns toward the viewer, then both return. Barely visible breathing. The green eye glow stays steady and stays only in the eyes. The mouth stays closed and neutral. The last frame matches the first exactly so the clip loops. No text.

**11. `nyra-nod`** — `nyra-stare.png` (plays once, on the tour's last line)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, dark lighting, face and thin brow scar exactly as shown. This matte-black panther gives one slow, deliberate nod of approval: the head lowers, the eyes half close, it holds for a beat, then the head rises and the eyes open. Nothing else moves. The green eye glow stays only in the eyes. The mouth stays closed and neutral. The last frame matches the first exactly. No text.

---

## 3. New gestures (Part B — optional, after Part A works)

These replace the stills still missing from `docs/ASSET_PROMPTS.md` §1. Each
plays once, then returns to its loop. They need a small tour script change, so
make them only if Part A looks right.

**12. `kix-wave`** — `kix-default.png` (first line of the tour)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo raises one glowing green boxing glove into frame and gives a friendly wave hello with a warm half-smile, then lowers it back to the starting pose. The gloves keep a soft steady glow. The last frame matches the first exactly. No text.

**13. `kix-point-up`** — `kix-default.png` (spotlight lines)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo eagerly points one glowing green boxing glove up and toward the top right of the frame, eyes following it, mouth slightly open as if explaining, then lowers it back to the starting pose. The gloves keep a soft steady glow. The last frame matches the first exactly. No text.

**14. `kix-celebrate`** — `kix-joy.png` (tour finale, level-ups)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo throws both glowing green boxing gloves high in full joy with a small jump, eyes bright, then lands and returns to the starting pose. The gloves keep a soft steady glow. The last frame matches the first exactly. No text.

**15. `kix-thinking`** — `kix-focus.png` (questions)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, lighting, face and bent ear tip exactly as shown. This photoreal kangaroo slowly raises one glowing green boxing glove to the chin and considers, calm and focused, then lowers it back to the starting pose. The gloves keep a soft steady glow. The last frame matches the first exactly. No text.

**16. `nyra-gesture-up`** — `nyra-stare.png` (spotlight lines)
> Animate this exact image with a locked-off camera: no zoom, pan or cut. Keep the flat near-black background, framing, dark lighting, face and thin brow scar exactly as shown. This matte-black panther slowly lifts one front paw into frame, angled up toward the top left, with a measuring look, holds, then lowers it. Calm and precise. The green eye glow stays only in the eyes. The mouth stays closed and neutral. The last frame matches the first exactly. No text.
