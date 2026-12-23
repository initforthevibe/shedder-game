import { canPlayRank, currentZone } from "./cards";
import { jokerReceiver } from "./apply";
import { extraDrawAllowed } from "./extraDraw";
import { answersNomination, rankOf, tableLocked } from "./powers";
import type { GameState } from "./types";

export interface LegalActions {
  playableCardIds: string[];
  canPickUp: boolean;
  canBlindFlip: boolean;
  canSwap: boolean;
  canLockSwap: boolean;
  nominationTargets: number[];
  counterJokerCardIds: string[];
  canSlap: boolean;
  stealCardIds: string[];
  counterEightCardIds: string[];
  allowAnyCard: boolean;
  canStupidTax: boolean;
  /** The stand-off's receiver holds a Joker Blocker (journey power-up). */
  canBlockJoker: boolean;
  /** A stuck player holds an Extra Draw (journey power-up) and the draw pile has a card. */
  canExtraDraw: boolean;
}

const NONE: LegalActions = {
  playableCardIds: [], canPickUp: false, canBlindFlip: false, canSwap: false, canLockSwap: false,
  nominationTargets: [], counterJokerCardIds: [], canSlap: false, stealCardIds: [], counterEightCardIds: [],
  allowAnyCard: false, canStupidTax: false, canBlockJoker: false, canExtraDraw: false,
};

export function legalActions(state: GameState, playerId: string): LegalActions {
  const idx = state.seats.findIndex((s) => s.playerId === playerId);
  if (idx < 0) return { ...NONE };
  const seat = state.seats[idx];
  if (state.phase === "stupidTax") {
    return { ...NONE, canStupidTax: !!state.stupidTax && idx === state.stupidTax.winnerSeat };
  }
  let stealCardIds: string[] = [];
  if (state.steal && state.steal.kind === "fourKind" && idx !== state.activeSeat && !seat.out) {
    const fourKindSteal = state.steal;
    const zone = currentZone(seat);
    if (zone !== "hole") {
      const matches = seat[zone].filter((c) => c.rank === fourKindSteal.rank);
      if (matches.length >= fourKindSteal.need) {
        stealCardIds = matches.slice(0, fourKindSteal.need).map((c) => c.id);
      }
    }
  }
  if (state.steal && state.steal.kind === "drawn" && idx === state.steal.seat && !seat.out) {
    const ids = state.steal.cardIds;
    stealCardIds = seat.hand.filter((c) => ids.includes(c.id)).map((c) => c.id);
  }
  let counterEightCardIds: string[] = [];
  // Counter-8 eligibility excludes only the actor (not the active seat): the post-skip active seat may also counter.
  if (state.steal && state.steal.kind === "counterEight" && idx !== state.steal.actor && !seat.out) {
    const zone = currentZone(seat);
    if (zone !== "hole") {
      const skipRank = rankOf("skip", state.config);
      counterEightCardIds = skipRank ? seat[zone].filter((c) => c.rank === skipRank).map((c) => c.id) : [];
    }
  }
  if (state.phase === "swap") {
    return { ...NONE, canSwap: !seat.lockedSwap, canLockSwap: !seat.lockedSwap, stealCardIds, counterEightCardIds };
  }
  if (state.phase === "aceNomination") {
    if (state.interrupt?.kind === "nomination" && state.interrupt.nominator === idx) {
      const targets = state.seats
        .map((x, i) => ({ x, i }))
        .filter((p) => !p.x.out) // self-nomination allowed: you may point the Ace back at yourself
        .map((p) => p.i);
      return { ...NONE, nominationTargets: targets, stealCardIds, counterEightCardIds };
    }
    return { ...NONE, stealCardIds, counterEightCardIds };
  }
  if (state.phase === "jokerStandoff") {
    if (state.interrupt?.kind !== "joker" || seat.out) return { ...NONE, stealCardIds, counterEightCardIds };
    const chain = state.interrupt.chain;
    // The receiver may block whatever they hold: a hole-only seat cannot counter but can still block.
    const canBlockJoker = jokerReceiver(state, chain) === idx && (state.powerUps?.[idx]?.blockers ?? 0) > 0;
    if (chain[chain.length - 1] === idx) return { ...NONE, stealCardIds, counterEightCardIds, canBlockJoker };
    const zone = currentZone(seat);
    if (zone === "hole") return { ...NONE, stealCardIds, counterEightCardIds, canBlockJoker };
    const jokers = (zone === "hand" ? seat.hand : seat.faceUp)
      .filter((x) => x.rank === "JOKER")
      .map((x) => x.id);
    return { ...NONE, counterJokerCardIds: jokers, stealCardIds, counterEightCardIds, canBlockJoker };
  }
  if (state.phase === "slapWindow") {
    if (state.interrupt?.kind !== "slap" || seat.out) return { ...NONE, stealCardIds, counterEightCardIds };
    const tapped = state.interrupt.taps.some((t) => t.seat === idx);
    return { ...NONE, canSlap: !tapped, stealCardIds, counterEightCardIds };
  }
  if (state.phase !== "turn" || state.activeSeat !== idx || seat.out) return { ...NONE, stealCardIds, counterEightCardIds };
  const canPickUp = state.pile.length > 0;
  const zone = currentZone(seat);
  if (zone === "hole") return { ...NONE, canBlindFlip: true, canPickUp, stealCardIds, counterEightCardIds };
  const source = zone === "hand" ? seat.hand : seat.faceUp;
  const playableCardIds = source
    .filter((c) => canPlayRank(c.rank, state.pile, state.config))
    .filter((c) => !state.mustAnswerNomination || answersNomination(c.rank, state.config))
    .map((c) => c.id);

  // Rule A — combined hand+tableau: when the whole hand is a single rank that can
  // be played now, the same-rank face-up tableau cards become co-playable, so a
  // play that empties the hand may continue into the tableau in one move.
  if (zone === "hand" && seat.hand.length > 0) {
    const handRank = seat.hand[0].rank;
    const handUniform = seat.hand.every((c) => c.rank === handRank);
    const rankPlayable =
      canPlayRank(handRank, state.pile, state.config) &&
      (!state.mustAnswerNomination || answersNomination(handRank, state.config));
    if (handUniform && rankPlayable) {
      for (const card of seat.faceUp) {
        if (card.rank === handRank) playableCardIds.push(card.id);
      }
    }
  }

  // Rule B — loose table-top play (the default; Table lock turns it off): on the tableau (hand
  // empty) you may select any card, even one that can't beat the pile; doing so eats the pile +
  // that card.
  const allowAnyCard =
    state.config.prison.noSafetyNet ||
    (!tableLocked(state.config) && zone === "faceUp");
  const canExtraDraw = extraDrawAllowed(state, idx);
  return { ...NONE, playableCardIds, canPickUp, allowAnyCard, stealCardIds, counterEightCardIds, canExtraDraw };
}
