import { createClient } from "@/lib/supabase/client";

/**
 * Lock-screen notifications (Web Push) for signed-in athletes. This phone's
 * push address is saved in Supabase (migration 015); the send-push Edge
 * Function sends friends' nudges, cheers and shared plans, and a 6 pm
 * reminder. Off until the athlete turns it on in Settings › Notifications.
 */

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushState =
  /** No push here (old browser, or the build has no key yet). */
  | "unsupported"
  /** The athlete said no; only the phone's settings can undo it. */
  | "blocked"
  | "off"
  | "on";

export interface PushPreferences {
  reminders: boolean;
  friends: boolean;
}

export function isPushSupported(): boolean {
  return (
    VAPID_PUBLIC_KEY !== "" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** The VAPID key as the bytes PushManager wants. */
export function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = `${base64Url}${"=".repeat((4 - (base64Url.length % 4)) % 4)}`;
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/** This phone's push subscription, if any. Never waits on a worker that isn't there. */
async function existingSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function currentPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await existingSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

async function save(subscription: PushSubscription, preferences: PushPreferences): Promise<void> {
  const json = subscription.toJSON();
  const { error } = await createClient().rpc("save_push_subscription", {
    p_endpoint: subscription.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    p_reminders: preferences.reminders,
    p_friends: preferences.friends,
  });
  if (error) throw error;
}

/** Ask, subscribe this phone and save it. Resolves to the state after. */
export async function turnOnPush(preferences: PushPreferences): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  const manager = (await navigator.serviceWorker.ready).pushManager;
  const subscription =
    (await manager.getSubscription()) ??
    (await manager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  await save(subscription, preferences);
  return "on";
}

export async function turnOffPush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  const subscription = await existingSubscription();
  if (subscription) {
    await createClient().rpc("delete_push_subscription", { p_endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  return Notification.permission === "denied" ? "blocked" : "off";
}

/** The Settings switches changed: tell the server what this phone wants. */
export async function syncPushPreferences(preferences: PushPreferences): Promise<void> {
  if (!isPushSupported() || Notification.permission !== "granted") return;
  const subscription = await existingSubscription();
  if (subscription) await save(subscription, preferences);
}

/** A test notification to this athlete's phones, through the real path. */
export async function sendTestPush(): Promise<boolean> {
  const { data, error } = await createClient().functions.invoke<{ sent: number }>("send-push", {
    body: { type: "test" },
  });
  return !error && (data?.sent ?? 0) > 0;
}
