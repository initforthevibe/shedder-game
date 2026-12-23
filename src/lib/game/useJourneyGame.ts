"use client";

import type { GameEvent, GameState, PowerUpGrant } from "@/engine";
import { applyBossEdge } from "@/lib/journey/bossEdge";
import { grantFor } from "@/lib/journey/powerUps";
import type { JourneyTable } from "@/lib/journey/table";
import type { GameData } from "./useGame";
import { usePracticeGame } from "./usePracticeGame";

/**
 * Plays one journey level (DEV-593): the practice driver (same local engine, same bot scheduler,
 * same `GameData`) with the level's ruleset and bot dials. A thin adapter: the screens come with
 * DEV-594, and `/practice` does not use it. The table is read once, when the game starts.
 */
export function useJourneyGame(table: JourneyTable, onEvents: (events: GameEvent[]) => void): GameData & { startJokerDealt: boolean } {
  // The bot seats of this table (1 to 3, DEV-714): a duel seats one.
  const botIds = table.seats.slice(1).map((seat) => seat.profile_id);
  const edge = table.edge;
  // A boss duel's edge (DEV-1002) changes the deal before anyone acts; the boss sits on seat 1.
  const setup = edge.jokers > 0 ? (s: GameState) => applyBossEdge(s, 1, edge) : undefined;
  // Power-ups brought from the level sheet (DEV-1165): you are seat 0. Nothing brought passes nothing.
  const b = table.brought;
  const powerUps: Record<number, PowerUpGrant> | undefined = b.blockers + b.draws + b.startJokers > 0 ? { 0: grantFor(b) } : undefined;
  return usePracticeGame(table.config, onEvents, undefined, { difficulty: table.difficulty, botIds, setup, powerUps });
}
