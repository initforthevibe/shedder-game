import { avatarRarity, type AvatarRarity } from "@/lib/avatars";

/**
 * Premium characters stay a mystery until the viewer has unlocked them (owner request 2026-11-20):
 * the three legendaries and the mythic Golden Goose. The monthly characters (champ, plunger) are
 * NOT premium. This is the one list; extend it here and every preview follows. A test keeps it
 * equal to the legendary and mythic keys of `avatarRarity`.
 */
export const PREMIUM_AVATAR_KEYS = ["cardshark", "reaper", "lordshithead", "goose"] as const;
const PREMIUM: ReadonlySet<string> = new Set(PREMIUM_AVATAR_KEYS);

/** What stands in for a hidden name where there is little room (a caption under a small picture). */
export const MYSTERY_NAME = "???";
/** The neutral alt text of a hidden picture. Never names the character. */
export const MYSTERY_ALT = "A mystery character";

/** True for a premium character key. Set lookup, so prototype names and non-keys are never premium. */
export function isPremiumAvatar(key: unknown): boolean {
  return typeof key === "string" && PREMIUM.has(key);
}

export interface MysteryTreatment {
  /** Draw the picture blurred, with its name hidden. */
  mystery: boolean;
  /** The name to show: the real one, or MYSTERY_NAME. */
  name: string;
  /** The alt text for the picture: empty (decorative) when shown, neutral when hidden. */
  alt: string;
  /** The ring rarity to draw: a hidden character wears no ring (it would give the tier away). */
  rarity: AvatarRarity;
}

/**
 * How a PREVIEW of a character is drawn to a viewer who owns `unlocked`. A premium character the
 * viewer has not unlocked is a mystery; everything else is shown as it always was. `unlocked`
 * missing means nothing is unlocked (a signed-out visitor). Pure and decided from the viewer's
 * own unlocks only: use it for the viewer's own previews (level sheet, picker, homepage), never to
 * draw another player's chosen picture, which everyone sees sharp.
 */
export function mysteryTreatment(key: string, realName: string, unlocked?: ReadonlySet<string>): MysteryTreatment {
  const mystery = isPremiumAvatar(key) && !(unlocked?.has(key) ?? false);
  return mystery
    ? { mystery, name: MYSTERY_NAME, alt: MYSTERY_ALT, rarity: "starter" }
    : { mystery, name: realName, alt: "", rarity: avatarRarity(key) };
}
