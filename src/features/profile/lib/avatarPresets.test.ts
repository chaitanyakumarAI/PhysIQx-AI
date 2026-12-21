import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AVATAR_PRESETS, DEFAULT_AVATAR_PRESET, findAvatarPreset } from "./avatarPresets";

describe("avatar presets", () => {
  it("every preset has its image and a unique id and file", () => {
    for (const preset of AVATAR_PRESETS) {
      expect(existsSync(join(process.cwd(), "public", preset.src)), preset.src).toBe(true);
    }
    expect(new Set(AVATAR_PRESETS.map((p) => p.id)).size).toBe(AVATAR_PRESETS.length);
    expect(new Set(AVATAR_PRESETS.map((p) => p.src)).size).toBe(AVATAR_PRESETS.length);
  });

  it("a saved pick of a removed preset still resolves", () => {
    expect(findAvatarPreset("mature-enthusiast")?.id).toBe("old-school");
    // No close match: the caller falls back to the default.
    expect(findAvatarPreset("outdoor-adventurer")).toBeUndefined();
    expect(findAvatarPreset(null)).toBeUndefined();
    expect(DEFAULT_AVATAR_PRESET.id).toBe("gym-lover");
  });
});
