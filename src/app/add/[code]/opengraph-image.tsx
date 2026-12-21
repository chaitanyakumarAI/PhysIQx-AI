import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getInvitePreview } from "@/features/friends/api/invitePreview";
import { normalizeInviteCode } from "@/features/friends/lib/circle";

export const alt = "Join my training circle on PhysIQx";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** A PNG as a data URL, or null if it can't be read (the card still renders). */
async function pngDataUrl(bytes: Promise<Buffer>): Promise<string | null> {
  try {
    return `data:image/png;base64,${(await bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

/** The link preview chats show for an invite: who's asking, on brand. */
export default async function InviteImage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeInviteCode((await params).code);
  const preview = code ? await getInvitePreview(code) : null;
  const name = preview?.status === "found" ? preview.name : "A friend";
  // Literal paths so the deploy's file tracing bundles both images.
  const [art, mark] = await Promise.all([
    pngDataUrl(readFile(path.join(process.cwd(), "public/friends/invite-og.png"))),
    pngDataUrl(readFile(path.join(process.cwd(), "public/brand/logo-mark.png"))),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0a0d0b",
          color: "#ffffff",
          position: "relative",
        }}
      >
        {art && (
          // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img
          <img src={art} alt="" width={1200} height={630} style={{ position: "absolute", inset: 0, objectFit: "cover" }} />
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(90deg, rgba(10,13,11,0.92) 0%, rgba(10,13,11,0.6) 60%, rgba(10,13,11,0.2) 100%)",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 18, position: "relative" }}>
          {mark && (
            // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img
            <img src={mark} alt="" width={64} height={64} style={{ borderRadius: 14 }} />
          )}
          <span style={{ fontSize: 34, fontWeight: 700, color: "#22c55e", letterSpacing: 2 }}>PHYSIQX</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, position: "relative", maxWidth: 640 }}>
          <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05 }}>{`${name} wants to train with you`}</span>
          <span style={{ fontSize: 30, color: "#a1a1aa" }}>
            Join the circle. See each other&apos;s week, keep each other going.
          </span>
        </div>
      </div>
    ),
    size,
  );
}
