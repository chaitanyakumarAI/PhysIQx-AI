import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INTRO_ATTR, INTRO_BOOT, INTRO_SEEN_KEY, introBoot } from "./introGate";

const SKIP = ["/privacy", "/terms", "/auth"];

function setup({
  path = "/home",
  seen = false,
  reducedMotion = false,
  saveData = false,
  storageThrows = false,
} = {}) {
  const attrs: Record<string, string> = {};
  vi.stubGlobal("window", {
    location: { pathname: path },
    localStorage: {
      getItem: (k: string) => {
        if (storageThrows) throw new Error("blocked");
        return k === INTRO_SEEN_KEY && seen ? "2026-12-21" : null;
      },
    },
    matchMedia: (q: string) => ({ matches: reducedMotion && q.includes("reduce") }),
  });
  vi.stubGlobal("navigator", { connection: { saveData } });
  vi.stubGlobal("document", {
    documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
  });
  return attrs;
}

describe("launch intro gate", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("marks a first launch as pending", () => {
    const attrs = setup();
    introBoot(INTRO_SEEN_KEY, INTRO_ATTR, SKIP);
    expect(attrs[INTRO_ATTR]).toBe("pending");
  });

  it.each([
    ["already seen", { seen: true }],
    ["reduced motion", { reducedMotion: true }],
    ["data saver", { saveData: true }],
    ["a legal page", { path: "/privacy" }],
    ["an auth hop", { path: "/auth/callback" }],
    ["storage blocked", { storageThrows: true }],
  ])("skips the intro on %s", (_label, env) => {
    const attrs = setup(env);
    introBoot(INTRO_SEEN_KEY, INTRO_ATTR, SKIP);
    expect(attrs[INTRO_ATTR]).toBeUndefined();
  });

  it("does not skip pages that only share a prefix", () => {
    const attrs = setup({ path: "/termsxyz" });
    introBoot(INTRO_SEEN_KEY, INTRO_ATTR, SKIP);
    expect(attrs[INTRO_ATTR]).toBe("pending");
  });

  it("the inline script is self-contained", () => {
    const attrs = setup();
    new Function(INTRO_BOOT)();
    expect(attrs[INTRO_ATTR]).toBe("pending");
  });
});
