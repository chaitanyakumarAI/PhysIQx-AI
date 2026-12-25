/**
 * Remembers that this device chose to use PhysIQx without an account, so a
 * first launch shows the login screen once, not on every visit.
 */

const GUEST_CHOICE_KEY = "physiqx:guest-chosen:v1";

export function hasChosenGuest(): boolean {
  try {
    return window.localStorage.getItem(GUEST_CHOICE_KEY) !== null;
  } catch {
    // Storage blocked: treat as chosen, so nobody gets stuck on the login screen.
    return true;
  }
}

export function chooseGuest(): void {
  try {
    window.localStorage.setItem(GUEST_CHOICE_KEY, new Date().toISOString());
  } catch {
    // Storage blocked: nothing to remember.
  }
}
