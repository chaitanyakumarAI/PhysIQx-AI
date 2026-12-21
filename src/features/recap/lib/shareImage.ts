import { formatMinutes, formatSpan, formatVolume, type MonthRecap } from "./buildRecap";

/**
 * Gemini-made art behind the share card, once it's in public/recap/
 * (e.g. "/recap/recap-bg.webp"). Null: the plain dark card.
 */
export const RECAP_BACKGROUND: string | null = null;
const W = 1080;
const H = 1350;
const GREEN = "#22c55e";
const MUTED = "#a1a1aa";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function displayFont(): string {
  const family = getComputedStyle(document.body).getPropertyValue("--font-space-grotesk").trim();
  return family || "system-ui, sans-serif";
}

/**
 * The month as a 1080×1350 (4:5) image for stories and chats. Drawn on a
 * canvas from the recap numbers, so it works offline. No name, no body data.
 */
export async function renderRecapImage(recap: MonthRecap): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  const font = displayFont();
  await Promise.all([
    document.fonts.load(`700 100px ${font}`).catch(() => undefined),
    document.fonts.load(`500 40px ${font}`).catch(() => undefined),
  ]);

  ctx.fillStyle = "#0a0d0b";
  ctx.fillRect(0, 0, W, H);
  const art = RECAP_BACKGROUND ? await loadImage(RECAP_BACKGROUND) : null;
  if (art) {
    const scale = Math.max(W / art.width, H / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.drawImage(art, (W - w) / 2, (H - h) / 2, w, h);
  }
  const veil = ctx.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, "rgba(10,13,11,0.55)");
  veil.addColorStop(0.45, "rgba(10,13,11,0.35)");
  veil.addColorStop(1, "rgba(10,13,11,0.85)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, H);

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

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the image."))), "image/png"),
  );
}

/** Opens the share sheet with the image, or downloads it where sharing files isn't supported. */
export async function shareRecapImage(recap: MonthRecap): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await renderRecapImage(recap);
  const file = new File([blob], `physiqx-${recap.month}.png`, { type: "image/png" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `My ${recap.name} in training` });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Some browsers refuse at the last step: fall through to a download.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
