import { createClient } from "@supabase/supabase-js";
import { isSupabaseReachable } from "@/lib/supabase/reachability";

/**
 * Who an invite code belongs to, for the invite page and its link preview:
 * - found: the inviter's name and avatar preset;
 * - missing: no such code, or the inviter closed their link;
 * - unknown: couldn't check (server unreachable or not set up) — the page
 *   still offers to add, and the server decides.
 */
export type InvitePreview =
  | { status: "found"; name: string; avatarPreset: string | null }
  | { status: "missing" }
  | { status: "unknown" };

/** Works for signed-out visitors (anon key, no session): the inviter chose to share the link. */
export async function getInvitePreview(code: string): Promise<InvitePreview> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !(await isSupabaseReachable(url))) return { status: "unknown" };
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.rpc("invite_preview", { p_code: code });
    if (error) return { status: "unknown" };
    const row = (data as { name: string; avatar_preset: string | null }[] | null)?.[0];
    return row ? { status: "found", name: row.name, avatarPreset: row.avatar_preset } : { status: "missing" };
  } catch {
    return { status: "unknown" };
  }
}
