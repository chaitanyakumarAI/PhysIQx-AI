import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getInvitePreview } from "@/features/friends/api/invitePreview";
import { normalizeInviteCode } from "@/features/friends/lib/circle";

export const alt = "Join my training circle on PhysIQx";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function dataUrl(publicPath: string, type: string): Promise<string | null> {
  try {
    const bytes = await readFile(path.join(process.cwd(), "public", publicPath));
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

/** The link preview chats show for an invite: who's asking, on brand. */
export default async function InviteImage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeInviteCode((await params).code);
  const inviter = code ? await getInvitePreview(code) : null;
  const name = inviter?.name ?? "A friend";
  const [art, mark] = await Promise.all([
    dataUrl("friends/invite-og.png", "image/png"),
    dataUrl("brand/logo-mark.png", "image/png"),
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
        <div style={{ display: "flex", flexDirection: "column", gap: 16, position: "relative", maxWidth: 820 }}>
          <span style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05 }}>{`${name} wants to train with you`}</span>
          <span style={{ fontSize: 34, color: "#a1a1aa" }}>
            Join the circle. See each other&apos;s week, keep each other going.
          </span>
        </div>
      </div>
    ),
    size,
  );
}
