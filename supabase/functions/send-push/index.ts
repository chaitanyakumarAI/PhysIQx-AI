// send-push: PhysIQx lock-screen notifications (Web Push).
//
// Called by the database (migration 015) with no secret, so it trusts
// nothing in the request: every friend event is re-read and claimed in the
// database (recent, not yet pushed), and evening reminders are claimed once
// per athlete per day. A stray call can only send what was already due.
// "test" is the exception: it needs the signed-in athlete's own token and
// only ever reaches their own phones.
//
// Deploy with JWT verification off (the database calls carry no token).
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (optional).

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SITE = "https://phys-iq-x-ai.vercel.app";
const ALLOWED_ORIGINS = new Set([SITE, "http://localhost:3000"]);
/** A friend event older than this was missed; don't buzz about it late. */
const FRESH_MS = 10 * 60 * 1000;

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? SITE,
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

interface Payload {
  title: string;
  body: string;
  /** Path in the app to open on tap. */
  url: string;
  /** Same tag replaces the earlier notification instead of stacking. */
  tag: string;
}

type Audience = "friends" | "reminders" | "all";

async function sendTo(userId: string, audience: Audience, payload: Payload): Promise<number> {
  let query = db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId);
  if (audience !== "all") query = query.eq(audience, true);
  const { data: subscriptions } = await query;
  let sent = 0;
  for (const sub of subscriptions ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 * 6, urgency: "normal" },
      );
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      // The phone unsubscribed or the app was removed: forget the address.
      if (status === 404 || status === 410) {
        await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
    }
  }
  return sent;
}

async function nameOf(userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("name").eq("id", userId).maybeSingle();
  const name = (data?.name ?? "").trim();
  return name ? name.split(/\s+/)[0]! : "A friend";
}

const freshSince = () => new Date(Date.now() - FRESH_MS).toISOString();
const nowIso = () => new Date().toISOString();

async function onNudge(id: string): Promise<number> {
  const { data } = await db
    .from("nudges")
    .update({ pushed_at: nowIso() })
    .eq("id", id)
    .is("pushed_at", null)
    .gt("created_at", freshSince())
    .select("from_user, to_user")
    .maybeSingle();
  if (!data) return 0;
  return sendTo(data.to_user, "friends", {
    title: `${await nameOf(data.from_user)} nudged you`,
    body: "A friendly push to get a session in.",
    url: "/train",
    tag: "nudge",
  });
}

async function onShare(id: string): Promise<number> {
  const { data } = await db
    .from("plan_shares")
    .update({ pushed_at: nowIso() })
    .eq("id", id)
    .is("pushed_at", null)
    .gt("created_at", freshSince())
    .select("from_user, to_user")
    .maybeSingle();
  if (!data) return 0;
  return sendTo(data.to_user, "friends", {
    title: `${await nameOf(data.from_user)} shared a plan with you`,
    body: "Open PhysIQx to look it over or save it.",
    url: "/home",
    tag: `share-${id}`,
  });
}

async function onCheer(key: string, from: string): Promise<number> {
  const { data } = await db
    .from("cheers")
    .update({ pushed_at: nowIso() })
    .eq("milestone_key", key)
    .eq("from_user", from)
    .is("pushed_at", null)
    .gt("created_at", freshSince())
    .select("from_user, to_user")
    .maybeSingle();
  if (!data) return 0;
  return sendTo(data.to_user, "friends", {
    title: `${await nameOf(data.from_user)} cheered you on`,
    body: "They saw one of your milestones in the circle.",
    url: "/compete",
    tag: "cheer",
  });
}

interface Due {
  user_id: string;
  local_day: string;
  days_this_week: number;
  weekly_target: number;
}

async function onEvening(): Promise<number> {
  const { data } = await db.rpc("due_evening_reminders");
  let sent = 0;
  for (const due of (data ?? []) as Due[]) {
    const { data: claimed } = await db.rpc("claim_push", {
      p_user: due.user_id,
      p_kind: "evening",
      p_day: due.local_day,
    });
    if (!claimed) continue;
    sent += await sendTo(due.user_id, "reminders", {
      title: "Still time to train today",
      body:
        due.days_this_week === 0
          ? "A short session gets the week started."
          : `${due.days_this_week} of ${due.weekly_target} days this week. A short session counts.`,
      url: "/home",
      tag: "evening",
    });
  }
  return sent;
}

async function onTest(request: Request): Promise<number | null> {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  if (!data.user) return null;
  return sendTo(data.user.id, "all", {
    title: "Notifications are on",
    body: "This is how PhysIQx will reach you: friends and a 6 pm reminder.",
    url: "/profile/settings/notifications",
    tag: "test",
  });
}

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  return ALLOWED_ORIGINS.has(origin)
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        Vary: "Origin",
      }
    : {};
}

Deno.serve(async (request) => {
  const headers = { ...cors(request), "Content-Type": "application/json" };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return new Response("{}", { status: 405, headers });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string).slice(0, 200) : "");
  let sent: number | null = 0;
  switch (body.type) {
    case "nudge":
      sent = await onNudge(text("id"));
      break;
    case "share":
      sent = await onShare(text("id"));
      break;
    case "cheer":
      sent = await onCheer(text("key"), text("from"));
      break;
    case "evening":
      sent = await onEvening();
      break;
    case "test":
      sent = await onTest(request);
      if (sent === null) return new Response('{"error":"sign in"}', { status: 401, headers });
      break;
    default:
      return new Response('{"error":"unknown type"}', { status: 400, headers });
  }
  return new Response(JSON.stringify({ sent }), { headers });
});
