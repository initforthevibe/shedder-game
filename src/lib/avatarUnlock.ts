import type { SupabaseClient } from "@supabase/supabase-js";
import { isAvatarKey, isLockedAvatarKey, type AvatarKey } from "@/lib/avatars";
import { loadAchievements } from "@/lib/achievements/load";
import { loadJourneyProgress } from "@/lib/journey/progressData";
import { unlockedCharacters } from "@/lib/journey/unlocks";

/**
 * The one place that decides whether a server action may store a character as a player's picture
 * (DEV-595). Every write of `profiles.avatar` goes through `avatarWrite` first: the account page's
 * Save, the welcome step. A free key keeps the browser-session write; a locked one needs the unlock
 * (journey progress or a monthly title, both read with the service client) and is then written with
 * the service client, because migration 0034 refuses a browser session that writes a locked key.
 */
export type AvatarWrite = "invalid" | "free" | "locked";

/** Pure: what kind of write a submitted value is. Anything that is not a pickable key is invalid. */
export function avatarWrite(value: unknown): AvatarWrite {
  if (!isAvatarKey(value)) return "invalid";
  return isLockedAvatarKey(value) ? "locked" : "free";
}

/** Pure: may a player who owns `owned` store `key`? A free key is always fine. */
export function mayStoreAvatar(key: string, owned: ReadonlySet<string>): boolean {
  if (!isAvatarKey(key)) return false;
  return !isLockedAvatarKey(key) || owned.has(key);
}

/**
 * The characters this account owns, or null when something could not be read (callers then refuse
 * a locked key: fail closed). `db` is the service client, `userId` the session user's id.
 */
export async function loadOwnedCharacters(db: SupabaseClient, userId: string): Promise<Set<AvatarKey> | null> {
  const journey = await loadJourneyProgress(db, userId);
  const achievements = await loadAchievements(db, userId);
  if (!journey || !achievements) return null;
  return unlockedCharacters({ journey, monthAwards: achievements.awards });
}
