import { AVATARS, LOCKED_AVATAR_KEYS, avatarRarity, type AvatarKey, type AvatarRarity, type LockedAvatarKey } from "@/lib/avatars";
import type { MonthAward } from "@/lib/achievements/months";
import { unlockedRewards, type JourneyProgress } from "./progress";

export { avatarRarity, type AvatarRarity };

/**
 * Which characters a player owns (DEV-595, spec docs/superpowers/specs/2026-11-19-journey-sync-and-unlocks-design.md).
 * Derived, never granted: a pure function of the account's journey progress and its monthly titles.
 *
 *   starters (the twelve and R2-P2) .... always
 *   champ ............................. a "Winner of the month" title (monthWin)
 *   plunger ........................... a "Shithead of the month" title (shitheadOfMonth)
 *   cardshark / reaper / lordshithead . level 8 / 9 / 10 beaten, any star
 *   goose ............................. all 15 stars and beat all six bosses
 */
const JOURNEY_UNLOCK: Record<string, LockedAvatarKey> = {
  "legendary-card-shark": "cardshark",
  "legendary-the-reaper": "reaper",
  "legendary-lord-shithead": "lordshithead",
  "mythic-golden-goose": "goose",
};

/** How to get each locked character, in the words the picker shows. */
export const UNLOCK_HINT: Record<LockedAvatarKey, string> = {
  champ: "Win a month",
  plunger: "Be the shithead of a month",
  cardshark: "Beat level 8 of the Journey",
  reaper: "Beat level 9 of the Journey",
  lordshithead: "Beat level 11 of the Journey",
  goose: "Get all 15 stars and beat all six bosses",
};

/**
 * The characters the journey alone unlocks, for previews that know only the viewer's journey
 * progress (the level sheet): monthly titles never unlock a premium character.
 */
export function unlockedFromJourney(journey: JourneyProgress): Set<AvatarKey> {
  return unlockedCharacters({ journey, monthAwards: [] });
}

export function unlockedCharacters(input: {
  journey: JourneyProgress;
  monthAwards: readonly Pick<MonthAward, "kind">[];
}): Set<AvatarKey> {
  const locked: readonly string[] = LOCKED_AVATAR_KEYS;
  const owned = new Set<AvatarKey>(AVATARS.filter((a) => !locked.includes(a.key)).map((a) => a.key));
  if (input.monthAwards.some((a) => a.kind === "monthWin")) owned.add("champ");
  if (input.monthAwards.some((a) => a.kind === "shitheadOfMonth")) owned.add("plunger");
  for (const reward of unlockedRewards(input.journey)) {
    const key = JOURNEY_UNLOCK[reward];
    if (key) owned.add(key);
  }
  return owned;
}
