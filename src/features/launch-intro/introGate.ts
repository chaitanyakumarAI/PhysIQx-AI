/**
 * First-launch gate for the launch intro ("Out of the Dark": Nyra's swipe,
 * Kix's final punch, the glove becomes the app icon).
 *
 * The intro plays once per device. The decision has to be made before the
 * first paint, or the screen underneath would flash before the player
 * mounts, so it runs as a tiny inline script in <head> (`INTRO_BOOT`). That
 * script sets `data-intro="pending"` on <html>; globals.css turns that into a
 * full-screen brand-background cover, and `LaunchIntro` plays the film over it.
 */

/** localStorage flag: set once the intro has played (or been skipped). */
export const INTRO_SEEN_KEY = "physiqx:intro-seen:v1";

/** Attribute on <html> meaning "the intro is about to play". */
export const INTRO_ATTR = "data-intro";

export const INTRO_SOURCES = {
  webm: "/launch/intro.webm",
  mp4: "/launch/intro.mp4",
} as const;

/** Pages a first visit can land on directly where a film would be in the way. */
const SKIP_PATHS = ["/privacy", "/terms", "/auth"];

/**
 * Runs in <head> before the first paint. Must stay self-contained (no
 * imports, no outer variables): it is stringified into the page.
 */
export function introBoot(key: string, attr: string, skipPaths: string[]): void {
  try {
    const path = window.location.pathname;
    if (skipPaths.some((p) => path === p || path.startsWith(p + "/"))) return;
    if (window.localStorage.getItem(key)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection && connection.saveData) return;
    document.documentElement.setAttribute(attr, "pending");
  } catch {
    // Storage blocked (private mode) or an old browser: no intro.
  }
}

export const INTRO_BOOT = `(${introBoot.toString()})(${JSON.stringify(INTRO_SEEN_KEY)},${JSON.stringify(
  INTRO_ATTR,
)},${JSON.stringify(SKIP_PATHS)});`;

export function markIntroSeen(): void {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, new Date().toISOString());
  } catch {
    // Storage blocked: it simply plays again next launch.
  }
}
