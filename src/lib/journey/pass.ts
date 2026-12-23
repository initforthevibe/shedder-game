import type { Star } from "./difficulty";
import type { JourneyLevel } from "./levels";

/** The id of the human seat in every journey (and practice) game. */
export const YOU = "you";

/** Won means finished first. */
export function youWon(finishedOrder: readonly string[], youId: string = YOU): boolean {
  return finishedOrder[0] === youId;
}

/** 1 for the winner, up to the number of players; 0 when you are not in the list. */
export function placeOf(finishedOrder: readonly string[], youId: string = YOU): number {
  return finishedOrder.indexOf(youId) + 1;
}

/**
 * A level is soft when a pass is enough: no boss, and only at star 1 (DEV-713, owner decision
 * 2026-11-20). Boss levels, and stars 2 and 3 on any level, need a win.
 */
export function isSoftLevel(level: Pick<JourneyLevel, "boss">, star: Star): boolean {
  return star === 1 && !level.boss;
}

/**
 * Did this game pass the level? A win (finishing first) always passes. On a soft level (see
 * `isSoftLevel`) not finishing last passes too: "not becoming the shithead". With two players "not
 * last" is a win anyway. `players` defaults to the length of the finishing order, which at game
 * over holds every seat (the shithead last). You must be in the order to pass. Pure.
 */
export function levelPassed(
  level: Pick<JourneyLevel, "boss">,
  star: Star,
  finishedOrder: readonly string[],
  youId: string = YOU,
  players: number = finishedOrder.length,
): boolean {
  if (youWon(finishedOrder, youId)) return true;
  if (!isSoftLevel(level, star)) return false;
  const place = placeOf(finishedOrder, youId);
  return place >= 1 && place < players;
}
