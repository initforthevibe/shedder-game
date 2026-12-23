import { REMOVED_PLAYER_NAME } from "@/lib/game/removedPlayer";
import type { RankableRow } from "./ranking";

/** One stored game result. `profile_id` is null once that player deleted their account (DEV-560). */
export interface ResultRow {
  profile_id: string | null;
  position: number;
  points: number | null;
  was_shithead: boolean;
}

/** Profile id used for the combined row of removed players (never a real uuid). */
export const REMOVED_ROW_ID = "removed";

export interface PlayerProfile {
  display_name: string | null;
  avatar: string | null;
}

export type LeaderboardInput = RankableRow & { avatar: string | null };

/**
 * Sums game results per player into the rows `rankLeaderboard` sorts. Results whose player was
 * removed (null profile id, or a profile that no longer exists) cannot be told apart, so they are
 * combined into one row named "Removed player" with the default avatar (null). Pure.
 */
export function aggregateLeaderboard(
  results: readonly ResultRow[],
  profiles: ReadonlyMap<string, PlayerProfile> | Record<string, PlayerProfile>,
): LeaderboardInput[] {
  const lookup = (id: string): PlayerProfile | undefined =>
    profiles instanceof Map ? profiles.get(id) : (profiles as Record<string, PlayerProfile>)[id];

  const agg = new Map<string, LeaderboardInput>();
  for (const row of results) {
    const profile = row.profile_id ? lookup(row.profile_id) : undefined;
    const key = row.profile_id && profile ? row.profile_id : REMOVED_ROW_ID;
    let entry = agg.get(key);
    if (!entry) {
      entry = {
        profileId: key,
        displayName: key === REMOVED_ROW_ID ? null : (profile?.display_name ?? null),
        avatar: key === REMOVED_ROW_ID ? null : (profile?.avatar ?? null),
        points: 0,
        games: 0,
        wins: 0,
        shitheadCount: 0,
      };
      agg.set(key, entry);
    }
    entry.points += row.points ?? 0;
    entry.games += 1;
    if (row.position === 1) entry.wins += 1;
    if (row.was_shithead) entry.shitheadCount += 1;
  }
  return [...agg.values()];
}

/** The name the leaderboard shows for a row with no display name. */
export const REMOVED_ROW_NAME = REMOVED_PLAYER_NAME;
