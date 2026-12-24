import { IRON12_ART, IRON12_NEEDED, IRON12_WEEKS, type Iron12Progress } from "@/lib/gamification/iron12";
import {
  SHARE_GREEN as GREEN,
  SHARE_H as H,
  SHARE_MUTED as MUTED,
  SHARE_W as W,
  canvasToPng,
  createShareCanvas,
  loadImage,
  prepareDisplayFont,
  shareImageFile,
  type ShareOutcome,
} from "@/lib/shareImage";
import { RECAP_BACKGROUND } from "@/features/recap/lib/shareImage";

/** What the image celebrates: one banked week, or the finished run. */
export type Iron12ShareMoment = { kind: "week"; week: number } | { kind: "finish" };

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function iron12Headline(moment: Iron12ShareMoment): string {
  return moment.kind === "finish" ? "Finished" : `Week ${moment.week} done`;
}

/**
 * A 1080×1350 (4:5) Iron 12 card: the badge, the moment, and the 12-week
 * grid. Drawn on the device from the run, so it works offline. No name,
 * no weights, no body data.
 */
export async function renderIron12Image(progress: Iron12Progress, moment: Iron12ShareMoment): Promise<Blob> {
  const font = await prepareDisplayFont();
  const { canvas, ctx } = await createShareCanvas(RECAP_BACKGROUND);
  const x = 84;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = GREEN;
  ctx.font = `700 34px ${font}`;
  ctx.fillText("PHYSIQX", x, 130);

  // The badge, top right, with a soft green glow behind it.
  const badge = IRON12_ART ? await loadImage(IRON12_ART) : null;
  if (badge) {
    const size = 360;
    const bx = W - x - size + 20;
    const by = 70;
    const glow = ctx.createRadialGradient(bx + size / 2, by + size / 2, 20, bx + size / 2, by + size / 2, size * 0.7);
    glow.addColorStop(0, "rgba(34,197,94,0.28)");
    glow.addColorStop(1, "rgba(34,197,94,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(bx - size * 0.3, by - size * 0.3, size * 1.6, size * 1.6);
    const scale = Math.min(size / badge.width, size / badge.height);
    ctx.drawImage(badge, bx + (size - badge.width * scale) / 2, by + (size - badge.height * scale) / 2, badge.width * scale, badge.height * scale);
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 120px ${font}`;
  ctx.fillText("Iron 12", x, 330);
  ctx.fillStyle = GREEN;
  ctx.font = `700 84px ${font}`;
  ctx.fillText(iron12Headline(moment), x, 440);

  // The 12 weeks, two rows of six; banked weeks filled, the rest outlined.
  const cols = 6;
  const gap = 22;
  const cell = (W - 2 * x - gap * (cols - 1)) / cols;
  const gridY = 540;
  progress.weeks.forEach((week, i) => {
    const cx = x + (i % cols) * (cell + gap);
    const cy = gridY + Math.floor(i / cols) * (cell + gap);
    roundedRect(ctx, cx, cy, cell, cell, 22);
    if (week.countedOn) {
      ctx.fillStyle = GREEN;
      ctx.fill();
      ctx.fillStyle = "#0a0d0b";
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = week.state === "current" ? "rgba(34,197,94,0.7)" : "rgba(255,255,255,0.14)";
      ctx.stroke();
      ctx.fillStyle = MUTED;
    }
    ctx.font = `700 44px ${font}`;
    ctx.textAlign = "center";
    ctx.fillText(String(week.index), cx + cell / 2, cy + cell / 2 + 16);
    ctx.textAlign = "left";
  });

  const statsY = gridY + 2 * cell + gap + 150;
  const stats: [string, string][] = [
    [`${progress.banked} / ${IRON12_NEEDED}`, "weeks banked"],
    [`${progress.target}`, progress.target === 1 ? "training day a week" : "training days a week"],
  ];
  stats.forEach(([value, label], i) => {
    const sx = x + i * 470;
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 80px ${font}`;
    ctx.fillText(value, sx, statsY);
    ctx.fillStyle = MUTED;
    ctx.font = `500 36px ${font}`;
    ctx.fillText(label, sx, statsY + 52);
  });

  ctx.fillStyle = MUTED;
  ctx.font = `500 34px ${font}`;
  ctx.fillText(`Hit the weekly goal in ${IRON12_NEEDED} of ${IRON12_WEEKS} weeks.`, x, H - 150, W - 2 * x);
  ctx.font = `500 30px ${font}`;
  ctx.fillText("Tracked with PhysIQx", x, H - 70);

  return canvasToPng(canvas);
}

export async function shareIron12Image(progress: Iron12Progress, moment: Iron12ShareMoment): Promise<ShareOutcome> {
  const blob = await renderIron12Image(progress, moment);
  const suffix = moment.kind === "finish" ? "finished" : `week-${moment.week}`;
  return shareImageFile(blob, `physiqx-iron12-${suffix}.png`, `Iron 12: ${iron12Headline(moment)}`);
}
