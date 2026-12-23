import { buildDeck } from "./deck";
import { seedToState, shuffle } from "./rng";
import type { GameState, PowerUpGrant, Rank, RuleConfig, SeatState } from "./types";

/** Card quality for the loser's tax, best first. Wilds best; 3 worst. */
export const TAX_ORDER: Rank[] = [
  "JOKER", "2", "10", "5", "A", "K", "Q", "J", "9", "8", "7", "6", "4", "3",
];

/**
 * Swaps one real JOKER from the draw pile with the seat's weakest non-joker hand card (worst by TAX_ORDER);
 * the replaced card goes into the draw pile's slot. Mutates `state` (callers pass a clone or a fresh deal) and
 * does not reshuffle. Returns false when there is no joker in the draw pile or no hand card to swap.
 */
export function swapJokerIntoHand(state: GameState, seat: number): boolean {
  const me = state.seats[seat];
  if (!me) return false;
  const j = state.drawPile.findIndex((c) => c.rank === "JOKER");
  if (j < 0) return false;
  const q = (rank: string): number => TAX_ORDER.indexOf(rank as Rank);
  let worst = -1;
  me.hand.forEach((c, i) => {
    if (c.rank !== "JOKER" && (worst < 0 || q(c.rank) > q(me.hand[worst].rank))) worst = i;
  });
  if (worst < 0) return false;
  const joker = state.drawPile[j];
  state.drawPile[j] = me.hand[worst];
  me.hand[worst] = joker;
  return true;
}

export interface CreateGameOptions {
  seed: string;
  playerIds: string[];
  config: RuleConfig;
  tax?: { winnerId: string; shitheadId: string };
  now?: number; // wall-clock ms; seeds the stupid-tax forfeit deadline (caller supplies the clock)
  /** Journey power-ups per seat index. Absent: the deal and the state are exactly as before. */
  powerUps?: Record<number, PowerUpGrant>;
}

export function createGame(opts: CreateGameOptions): GameState {
  const { seed, playerIds, config } = opts;
  const max = config.deckCount === 1 ? 5 : 10;
  if (playerIds.length < 2 || playerIds.length > max) {
    throw new Error(`player count must be 2-${max} with ${config.deckCount} deck(s)`);
  }
  const { items: deck, state: rngState } = shuffle(buildDeck(config), seedToState(seed));
  const seats: SeatState[] = playerIds.map((playerId) => ({
    playerId, hand: [], faceUp: [], hole: [], lockedSwap: false, out: false,
  }));
  for (const zone of ["hole", "faceUp", "hand"] as const) {
    for (const seat of seats) {
      for (let i = 0; i < 3; i++) seat[zone].push(deck.pop()!);
    }
  }
  const state: GameState = {
    config, seats, drawPile: deck,
    pile: [], burned: [],
    direction: 1, activeSeat: -1, phase: "swap",
    finishedOrder: [], rngState, version: 0,
    interrupt: null, mustAnswerNomination: false, turnDeadline: 0, steal: null, stupidTax: null,
  };
  if (opts.powerUps) {
    state.powerUps = {};
    for (const [key, grant] of Object.entries(opts.powerUps)) {
      const seat = Number(key);
      if (!state.seats[seat]) continue;
      let dealt = false;
      if (grant.startJoker && !state.seats[seat].hand.some((c) => c.rank === "JOKER")) {
        dealt = swapJokerIntoHand(state, seat);
        if (dealt) {
          const mixed = shuffle(state.drawPile, state.rngState);
          state.drawPile = mixed.items;
          state.rngState = mixed.state;
        }
      }
      state.powerUps[seat] = { blockers: grant.blockers, draws: grant.draws, startJokerDealt: dealt };
    }
  }
  if (opts.tax && config.prison.losersTax) {
    const winnerSeat = state.seats.findIndex((x) => x.playerId === opts.tax!.winnerId);
    const shitheadSeat = state.seats.findIndex((x) => x.playerId === opts.tax!.shitheadId);
    if (winnerSeat >= 0 && shitheadSeat >= 0 && winnerSeat !== shitheadSeat) {
      state.phase = "stupidTax";
      state.stupidTax = { winnerSeat, shitheadSeat };
      if (config.timers.taxMs > 0 && opts.now != null) {
        state.turnDeadline = opts.now + config.timers.taxMs;
      }
    }
  }
  return state;
}
