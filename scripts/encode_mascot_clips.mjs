#!/usr/bin/env node
/**
 * encode_mascot_clips.mjs
 * Turns raw generated tour clips (docs/ANIMATION_PROMPTS.md) into what the
 * app serves. Run from the project root:
 *
 *   node scripts/encode_mascot_clips.mjs [inputDir]
 *
 * inputDir defaults to design/mascots/clips/. Each file must be named after
 * its pose, e.g. kix-joy.mp4, nyra-stare.mov. For each one this writes
 * public/mascots/stage/clips/<name>.webm and .mp4:
 *   - centre-cropped to 3:4 and scaled to 540x720, the stage cuts' exact size
 *     (the start frames are 2x those cuts, so clip and still line up);
 *   - 30 fps, no audio, VP9 (webm) and H.264 with faststart (mp4).
 * Then add each name to TOUR_CLIPS in src/features/tour/clips.ts.
 *
 * Needs ffmpeg on PATH, or FFMPEG=/path/to/ffmpeg.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

const ROOT = process.cwd();
const INPUT = process.argv[2] ?? join(ROOT, "design", "mascots", "clips");
const OUTPUT = join(ROOT, "public", "mascots", "stage", "clips");
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const STILLS = join(ROOT, "public", "mascots", "stage");

const FILTER = "crop='min(iw,ih*3/4)':'min(ih,iw*4/3)',scale=540:720:flags=lanczos,fps=30,format=yuv420p";

function run(args) {
  const result = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    stdio: "inherit",
  });
  if (result.error) {
    console.error(`Couldn't run ffmpeg (${result.error.message}). Install it or set FFMPEG.`);
    process.exit(1);
  }
  return result.status === 0;
}

if (!existsSync(INPUT)) {
  console.error(`No input folder: ${INPUT}`);
  process.exit(1);
}
mkdirSync(OUTPUT, { recursive: true });

const files = readdirSync(INPUT).filter((file) => /\.(mp4|mov|webm|mkv)$/i.test(file));
if (files.length === 0) console.log(`No clips in ${INPUT}`);

const encoded = [];
for (const file of files) {
  const name = basename(file, extname(file)).toLowerCase();
  if (!existsSync(join(STILLS, `${name}.webp`))) {
    console.warn(`  SKIP ${file}: no stage still named ${name}.webp, so it isn't a tour pose`);
    continue;
  }
  const input = join(INPUT, file);
  const webm = join(OUTPUT, `${name}.webm`);
  const mp4 = join(OUTPUT, `${name}.mp4`);
  const ok =
    run(["-i", input, "-an", "-vf", FILTER, "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", "-row-mt", "1", webm]) &&
    run(["-i", input, "-an", "-vf", FILTER, "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-movflags", "+faststart", mp4]);
  if (!ok) {
    console.error(`  FAIL ${file}`);
    continue;
  }
  const kb = (path) => `${Math.round(statSync(path).size / 1024)} KB`;
  console.log(`  OK  ${name}  webm ${kb(webm)} · mp4 ${kb(mp4)}`);
  encoded.push(name);
}

if (encoded.length > 0) {
  console.log("\nAdd to TOUR_CLIPS in src/features/tour/clips.ts:");
  for (const name of encoded) {
    console.log(`  "${name}": { loop: ${name === "nyra-nod" ? "false" : "true"} },`);
  }
}
