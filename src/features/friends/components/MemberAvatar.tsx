import { Avatar, type AvatarProps } from "@/components/ui/Avatar";
import { findAvatarPreset } from "@/features/profile/lib/avatarPresets";

/** A friend's avatar: their preset portrait, else initials. Uploaded photos stay private. */
export function MemberAvatar({ preset, ...props }: Omit<AvatarProps, "src"> & { preset: string | null }) {
  return <Avatar src={findAvatarPreset(preset)?.src} {...props} />;
}
