import type { Card, GameState, Rank, SeatState, Suit } from "../types";
import { basicConfig } from "../types";

let n = 0;
/** Test card factory: c('7S'), c('10H'), c('JOKER'). Ids are unique per call. */
export function c(spec: string): Card {
  if (spec === "JOKER") return { id: `t${n++}`, rank: "JOKER", suit: "X" };
  const suit = spec.slice(-1) as Suit;
  const rank = spec.slice(0, -1) as Rank;
  return { id: `t${n++}`, rank, suit };
}

export function seat(
  playerId: string,
  zones: { hand?: Card[]; faceUp?: Card[]; hole?: Card[] } = {},
): SeatState {
  return {
    playerId,
    hand: zones.hand ?? [],
    faceUp: zones.faceUp ?? [],
    hole: zones.hole ?? [],
    lockedSwap: true,
    out: false,
  };
}

/** Hand-built state for scenario tests, defaulting to a 'turn'-phase basic game. */
export function makeState(over: Partial<GameState>): GameState {
  return {
    config: basicConfig(1),
    seats: [],
    drawPile: [],
    pile: [],
    burned: [],
    direction: 1,
    activeSeat: 0,
    phase: "turn",
    finishedOrder: [],
    rngState: 1,
    version: 0,
    interrupt: null,
    mustAnswerNomination: false,
    turnDeadline: 0,
    steal: null,
    stupidTax: null,
    ...over,
  };
}
