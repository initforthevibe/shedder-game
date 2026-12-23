import { rankLeaderboard } from "@/lib/leagues/ranking";
import { monthKey } from "./time";

/** One finished game for one player. `profileId` is null for a removed player (counts toward nothing). */
export interface PoolResult {
  gameId: string;
  profileId: string | null;
  position: number;
  points: number;
  wasShithead: boolean;
  finishedAt: string;
}

/** A player needs this many games in a month to be in the running for a monthly title. */
export const MONTH_MIN_GAMES = 5;
/** Shithead of the month also needs at least this many shithead finishes. */
export const SHITHEAD_MIN_COUNT = 2;
/** At least this many players must qualify, else a title would be a walkover. */
export const MONTH_MIN_PLAYERS = 2;

export type MonthAwardKind = "monthWin" | "shitheadOfMonth";
export interface MonthAward {
  month: string;
  kind: MonthAwardKind;
}

interface MonthRow {
  profileId: string;
  displayName: null;
  points: number;
  games: number;
  wins: number;
  shitheadCount: number;
}

/**
 * Titles `meId` holds for CLOSED months (a month before the current Amsterdam month). The pool is the
 * player and everyone who shared a game with them: a title means best of your own table crowd.
 * - Month win: first on the league ladder (points, fewer shitheads, more wins, fewer games); a player
 *   level on all four shares it.
 * - Shithead of the month: most shithead finishes (at least SHITHEAD_MIN_COUNT); a tie on the top
 *   count shares it.
 */
export function monthAwards(pool: readonly PoolResult[], meId: string, now: Date): MonthAward[] {
  const current = monthKey(now);
  const byMonth = new Map<string, Map<string, MonthRow>>();
  for (const r of pool) {
    if (r.profileId === null) continue;
    const month = monthKey(r.finishedAt);
    if (month >= current) continue;
    let rows = byMonth.get(month);
    if (!rows) byMonth.set(month, (rows = new Map()));
    let row = rows.get(r.profileId);
    if (!row) {
      row = { profileId: r.profileId, displayName: null, points: 0, games: 0, wins: 0, shitheadCount: 0 };
      rows.set(r.profileId, row);
    }
    row.games += 1;
    row.points += r.points;
    if (r.position === 1) row.wins += 1;
    if (r.wasShithead) row.shitheadCount += 1;
  }

  const awards: MonthAward[] = [];
  for (const month of [...byMonth.keys()].sort()) {
    const eligible = [...byMonth.get(month)!.values()].filter((r) => r.games >= MONTH_MIN_GAMES);
    if (eligible.length < MONTH_MIN_PLAYERS) continue;

    const mine = rankLeaderboard(eligible).find((r) => r.profileId === meId);
    if (mine && mine.rank === 1) awards.push({ month, kind: "monthWin" });

    const most = Math.max(...eligible.map((r) => r.shitheadCount));
    const me = eligible.find((r) => r.profileId === meId);
    if (me && most >= SHITHEAD_MIN_COUNT && me.shitheadCount === most) {
      awards.push({ month, kind: "shitheadOfMonth" });
    }
  }
  return awards;
}
