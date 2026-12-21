import { createClient } from "@supabase/supabase-js";
import { isSupabaseReachable } from "@/lib/supabase/reachability";

export interface InvitePreview {
  name: string;
  avatarPreset: string | null;
}

/**
 * Who an invite code belongs to. Works for signed-out visitors (anon key,
 * no session): the inviter chose to share the link. Null when the code
 * doesn't exist, the server is unreachable, or friends isn't set up yet.
 */
export async function getInvitePreview(code: string): Promise<InvitePreview | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !(await isSupabaseReachable(url))) return null;
  try {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.rpc("invite_preview", { p_code: code });
    const row = (data as { name: string; avatar_preset: string | null }[] | null)?.[0];
    if (error || !row) return null;
    return { name: row.name, avatarPreset: row.avatar_preset };
  } catch {
    return null;
  }
}
