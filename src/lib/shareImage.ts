/**
 * Shared pieces for the share images the app draws on a canvas (the monthly
 * recap, Iron 12): drawn on the device from local numbers, so they work
 * offline, and handed to the system share sheet as a PNG file.
 */

export const SHARE_W = 1080;
export const SHARE_H = 1350;
export const SHARE_GREEN = "#22c55e";
export const SHARE_MUTED = "#a1a1aa";
export const SHARE_GROUND = "#0a0d0b";

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** The brand display font, loaded so the canvas doesn't fall back mid-draw. */
export async function prepareDisplayFont(): Promise<string> {
  const family = getComputedStyle(document.body).getPropertyValue("--font-space-grotesk").trim() || "system-ui, sans-serif";
  await Promise.all([
    document.fonts.load(`700 100px ${family}`).catch(() => undefined),
    document.fonts.load(`500 40px ${family}`).catch(() => undefined),
  ]);
  return family;
}

/** A 4:5 canvas on the app's ground colour, with optional cover art under a dark veil. */
export async function createShareCanvas(background: string | null): Promise<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");
  ctx.fillStyle = SHARE_GROUND;
  ctx.fillRect(0, 0, SHARE_W, SHARE_H);
  const art = background ? await loadImage(background) : null;
  if (art) {
    const scale = Math.max(SHARE_W / art.width, SHARE_H / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.drawImage(art, (SHARE_W - w) / 2, (SHARE_H - h) / 2, w, h);
  }
  const veil = ctx.createLinearGradient(0, 0, 0, SHARE_H);
  veil.addColorStop(0, "rgba(10,13,11,0.55)");
  veil.addColorStop(0.45, "rgba(10,13,11,0.35)");
  veil.addColorStop(1, "rgba(10,13,11,0.85)");
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, SHARE_W, SHARE_H);
  return { canvas, ctx };
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the image."))), "image/png"),
  );
}

export type ShareOutcome = "shared" | "downloaded" | "cancelled";

/** Opens the share sheet with the image, or downloads it where sharing files isn't supported. */
export async function shareImageFile(blob: Blob, fileName: string, title: string): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: "image/png" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Some browsers refuse at the last step: fall through to a download.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
