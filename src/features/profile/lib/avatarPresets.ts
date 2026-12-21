/**
 * The built-in avatars: 14 fitness personas (user-generated art, cropped
 * from avatars/Gemini_Generated_Image_*.png into public/avatars/). Each
 * file is cropped to just inside its own baked-in circle, so no generated
 * ring shows and every portrait sits the same way in the app's round frame
 * (2026-12-21). Ids are stable: persisted picks survive art swaps.
 */
export interface AvatarPreset {
  id: string;
  label: string;
  /** Path under public/. */
  src: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: "gen-z-boy", label: "Gen Z Boy", src: "/avatars/preset-1.png" },
  { id: "gen-z-girl", label: "Gen Z Girl", src: "/avatars/preset-2.png" },
  { id: "millennial-man", label: "Millennial Man", src: "/avatars/preset-3.png" },
  { id: "millennial-woman", label: "Millennial Woman", src: "/avatars/preset-4.png" },
  { id: "old-school", label: "Old-School Gentleman", src: "/avatars/preset-5.png" },
  { id: "gym-lover", label: "Gym Lover", src: "/avatars/preset-7.png" },
  { id: "runner", label: "Runner", src: "/avatars/preset-8.png" },
  { id: "yoga", label: "Yoga Practitioner", src: "/avatars/preset-9.png" },
  { id: "cyclist", label: "Cyclist", src: "/avatars/preset-10.png" },
  { id: "tech-nerd", label: "Tech Fitness Nerd", src: "/avatars/preset-11.png" },
  { id: "college-student", label: "College Student", src: "/avatars/preset-12.png" },
  { id: "creative-artist", label: "Creative Artist", src: "/avatars/preset-13.png" },
  { id: "minimalist-athlete", label: "Minimalist Athlete", src: "/avatars/preset-14.png" },
  { id: "city-athlete", label: "City Athlete", src: "/avatars/preset-16.png" },
];

/**
 * Presets the owner removed (2026-12-21), mapped to the closest look that
 * stays, so a saved pick still shows a similar face. Outdoor Adventurer has
 * no close match and falls back to the default.
 */
const RETIRED_PRESETS: Record<string, string> = {
  "mature-enthusiast": "old-school",
};

export function findAvatarPreset(id: string | null): AvatarPreset | undefined {
  const current = (id && RETIRED_PRESETS[id]) ?? id;
  return AVATAR_PRESETS.find((preset) => preset.id === current);
}

/**
 * Shown before the user has picked anything — a real portrait beats a
 * letter-in-a-circle as the profile's hero moment (visual-audit finding).
 * Gym Lover: the most goal-neutral persona of the set.
 */
export const DEFAULT_AVATAR_PRESET =
  AVATAR_PRESETS.find((preset) => preset.id === "gym-lover") ?? AVATAR_PRESETS[0]!;
