import { lobbySummary, type LobbyRuleset } from "@/lib/game/lobbySummary";
import type { TableLevel } from "@/lib/game/tableLevel";

// The "Live now" list of a league (spec 2.2). Pure shaping of what the server loaded; no room
// code and no room id ever reach the client, and nothing here reads a hand or a game state.

/** One row of `rail_live(league)` (migration 0035). `room_id` is used to find the players and then dropped. */
export interface RailLiveRow {
  game_id: string;
  room_id: string;
  started_at: string;
  ruleset: LobbyRuleset | null;
}

export interface LivePlayer {
  profileId: string;
  name: string;
  /** The shown picture (`shownAvatar`): a character key or an approved upload. */
  avatar: string;
}

export interface LiveGame {
  gameId: string;
  startedAt: string;
  players: LivePlayer[];
  ruleset: { label: string; level: TableLevel };
  watchers: number;
}

/** The keys of one `LiveGame`, in order. A test keeps the response to exactly these. */
export const LIVE_GAME_KEYS = ["gameId", "startedAt", "players", "ruleset", "watchers"] as const;

/**
 * Joins the railable games with their players (already in seat order) and live viewer counts.
 * A game whose players could not be loaded is left out rather than shown half-empty.
 */
export function shapeLiveGames(
  rows: readonly RailLiveRow[],
  playersByRoom: ReadonlyMap<string, LivePlayer[]>,
  watchersByGame: ReadonlyMap<string, number>,
): LiveGame[] {
  const games: LiveGame[] = [];
  for (const row of rows) {
    const players = playersByRoom.get(row.room_id);
    if (!players || players.length === 0) continue;
    const summary = lobbySummary(row.ruleset);
    games.push({
      gameId: row.game_id,
      startedAt: row.started_at,
      players,
      ruleset: { label: summary.rulesetLabel, level: summary.level },
      watchers: watchersByGame.get(row.game_id) ?? 0,
    });
  }
  return games;
}
