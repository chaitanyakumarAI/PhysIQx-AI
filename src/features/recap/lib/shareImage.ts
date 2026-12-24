import {
  SHARE_GREEN as GREEN,
  SHARE_H as H,
  SHARE_MUTED as MUTED,
  SHARE_W as W,
  canvasToPng,
  createShareCanvas,
  prepareDisplayFont,
  shareImageFile,
  type ShareOutcome,
} from "@/lib/shareImage";
import { formatMinutes, formatSpan, formatVolume, type MonthRecap } from "./buildRecap";

/** Gemini-made art behind the share card (public/recap/). Null: the plain dark card. */
export const RECAP_BACKGROUND: string | null = "/recap/recap-bg.webp";

/**
 * The month as a 1080×1350 (4:5) image for stories and chats. Drawn on a
 * canvas from the recap numbers, so it works offline. No name, no body data.
 */
export async function renderRecapImage(recap: MonthRecap): Promise<Blob> {
  const font = await prepareDisplayFont();
  const { canvas, ctx } = await createShareCanvas(RECAP_BACKGROUND);

  const x = 84;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GREEN;
  ctx.font = `700 34px ${font}`;
  ctx.fillText("PHYSIQX", x, 130);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 92px ${font}`;
  ctx.fillText(`My ${recap.name}`, x, 245);
  ctx.fillStyle = MUTED;
  ctx.font = `500 38px ${font}`;
  ctx.fillText(recap.complete ? "The whole month" : `${formatSpan(recap)} · so far`, x, 305);

  ctx.fillStyle = GREEN;
  ctx.font = `700 260px ${font}`;
  ctx.fillText(String(recap.trainingDays), x - 8, 590);
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 48px ${font}`;
  ctx.fillText(recap.trainingDays === 1 ? "training day" : "training days", x, 660);

  const stats: [string, string][] = [
    [String(recap.sessions), recap.sessions === 1 ? "workout" : "workouts"],
    [formatVolume(recap.volumeKg), "lifted"],
    [String(recap.sets), "sets"],
    [formatMinutes(recap.minutes), "trained"],
  ];
  stats.forEach(([value, label], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const sx = x + col * 470;
    const sy = 800 + row * 170;
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 72px ${font}`;
    ctx.fillText(value, sx, sy);
    ctx.fillStyle = MUTED;
    ctx.font = `500 36px ${font}`;
    ctx.fillText(label, sx, sy + 50);
  });

  const best = recap.records[0];
  if (best) {
    ctx.fillStyle = GREEN;
    ctx.font = `600 36px ${font}`;
    ctx.fillText("NEW RECORD", x, 1150);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 44px ${font}`;
    ctx.fillText(`${best.exerciseName}  ${best.weightKg} kg × ${best.reps}`, x, 1210, W - 2 * x);
  }

  ctx.fillStyle = MUTED;
  ctx.font = `500 30px ${font}`;
  ctx.fillText("Tracked with PhysIQx", x, H - 70);

  return canvasToPng(canvas);
}

/** Opens the share sheet with the image, or downloads it where sharing files isn't supported. */
export async function shareRecapImage(recap: MonthRecap): Promise<ShareOutcome> {
  return shareImageFile(await renderRecapImage(recap), `physiqx-${recap.month}.png`, `My ${recap.name} in training`);
}
