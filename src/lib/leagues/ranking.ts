/**
 * League leaderboard ranking, in one place. The ladder, in order:
 *   1. more points
 *   2. fewer shithead finishes
 *   3. more wins
 *   4. fewer games played
 *   5. still level on all four: the players share a rank (1, 2, 2, 4) and are listed by
 *      display name, case-insensitive, so the order is stable.
 * Pure: no React, no Supabase.
 */

export interface RankableRow {
  profileId: string;
  displayName: string | null;
  points: number;
  games: number;
  wins: number;
  shitheadCount: number;
}

export type RankedRow<T extends RankableRow> = T & {
  /** Standard competition rank: tied rows share it, the next rank skips. */
  rank: number;
  /** True when at least one other row has the same rank. */
  tied: boolean;
};

/** Negative when a ranks ahead of b on the four-rung ladder, 0 when level on all four. */
function compareLadder(a: RankableRow, b: RankableRow): number {
  if (a.points !== b.points) return b.points - a.points;
  if (a.shitheadCount !== b.shitheadCount) return a.shitheadCount - b.shitheadCount;
  if (a.wins !== b.wins) return b.wins - a.wins;
  return a.games - b.games;
}

function compareNames(a: RankableRow, b: RankableRow): number {
  // Rows without a name go after named ones; the profile id keeps the order total.
  if ((a.displayName === null) !== (b.displayName === null)) return a.displayName === null ? 1 : -1;
  const byName = (a.displayName ?? "").localeCompare(b.displayName ?? "", "en", { sensitivity: "base" });
  if (byName !== 0) return byName;
  return a.profileId < b.profileId ? -1 : a.profileId > b.profileId ? 1 : 0;
}

export function rankLeaderboard<T extends RankableRow>(rows: readonly T[]): RankedRow<T>[] {
  const sorted = [...rows].sort((a, b) => compareLadder(a, b) || compareNames(a, b));
  const ranked: RankedRow<T>[] = [];
  sorted.forEach((row, i) => {
    const prev = i > 0 ? ranked[i - 1] : null;
    const level = prev !== null && compareLadder(prev, row) === 0;
    ranked.push({ ...row, rank: level && prev ? prev.rank : i + 1, tied: false });
  });
  const perRank = new Map<number, number>();
  for (const row of ranked) perRank.set(row.rank, (perRank.get(row.rank) ?? 0) + 1);
  for (const row of ranked) row.tied = (perRank.get(row.rank) ?? 0) > 1;
  return ranked;
}
