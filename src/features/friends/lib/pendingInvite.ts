/**
 * An invite opened while signed out, kept until the athlete signs in or
 * signs up (any route, any provider), then finished on /add/[code].
 */
const KEY = "physiqx:pending-invite:v1";

export function rememberPendingInvite(code: string): void {
  try {
    window.localStorage.setItem(KEY, code);
  } catch {
    // Blocked storage: they can open the link again after signing in.
  }
}

export function takePendingInvite(): string | null {
  try {
    const code = window.localStorage.getItem(KEY);
    if (code) window.localStorage.removeItem(KEY);
    return code;
  } catch {
    return null;
  }
}

export function clearPendingInvite(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
