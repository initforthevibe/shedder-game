import { avatarRarity, type AvatarRarity } from "@/lib/avatars";

/**
 * The ring a picture wears for its rarity (DEV-595). Pure and cosmetic: the classes live in
 * globals.css and only draw a box-shadow, so no ring changes a size. A starter has no ring.
 */
const RING_CLASS: Record<AvatarRarity, string> = {
  starter: "",
  monthly: "ft-ring-monthly",
  legendary: "ft-ring-legendary",
  mythic: "ft-ring-mythic",
};

export const ringClassFor = (rarity: AvatarRarity): string => RING_CLASS[rarity];

/** The ring class for whatever avatar value is stored or shown (a key, an upload, a legacy symbol, null). */
export const ringClassForAvatar = (value: string | null | undefined): string => RING_CLASS[avatarRarity(value)];

const AVATAR_SRC = /^\/avatars\/([a-z0-9]+)\.webp$/;

/** The rarity of a picture from its image path (`/avatars/<key>.webp`); starter for any other path (uploads, the mascot). */
export function rarityFromSrc(src: string): AvatarRarity {
  const m = AVATAR_SRC.exec(src);
  return m ? avatarRarity(m[1]) : "starter";
}
