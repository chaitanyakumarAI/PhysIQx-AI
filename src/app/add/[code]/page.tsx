import type { Metadata } from "next";
import { getInvitePreview } from "@/features/friends/api/invitePreview";
import { AddFriendScreen } from "@/features/friends/components/AddFriendScreen";
import { normalizeInviteCode } from "@/features/friends/lib/circle";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = normalizeInviteCode((await params).code);
  const preview = code ? await getInvitePreview(code) : null;
  const title = preview?.status === "found" ? `Train with ${preview.name} on PhysIQx` : "Train with me on PhysIQx";
  const description = "Join my training circle. We'll see each other's week and keep each other going.";
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function AddFriendPage({ params }: Props) {
  const code = normalizeInviteCode((await params).code);
  const preview = code ? await getInvitePreview(code) : ({ status: "missing" } as const);
  return <AddFriendScreen code={code} preview={preview} />;
}
