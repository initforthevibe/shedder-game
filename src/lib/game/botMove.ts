import {
  answersNomination, applyAction, canPlayRank, isViolation, currentZone, effectiveTop, legalActions, naturalValue, powerOf, TAX_ORDER,
} from "@/engine";
import type { Action, Card, GameState, Rank, RuleConfig } from "@/engine";
import type { BotDifficulty } from "./botDifficulty";

/**
 * Optional extras for the bot policy. Without `difficulty` (every ordinary practice game) the policy
 * is exactly what it always was and `random` is never touched.
 */
export interface BotOptions {
  /** The journey dials (DEV-593). They only change which legal move is picked. */
  difficulty?: BotDifficulty;
  /** Random source for the dials, injectable for tests and the simulation. Default Math.random. */
  random?: () => number;
  /** The seat the dials aim at. Default 0, the practice human. */
  humanSeat?: number;
}

/** The pile size at which a bot with `spendBigPile` spends a joker or a burn card (the same as the average human). */
export const BIG_PILE = 5;

function worthSaving(rank: Rank, config: RuleConfig): boolean {
  if (rank === "JOKER") return true;
  const power = powerOf(rank, config);
  return power === "reset" || power === "burn";
}

/** Lower = dump sooner. */
function dumpValue(rank: Rank, config: RuleConfig): number {
  return worthSaving(rank, config) ? 99 : naturalValue(rank);
}

/** `holdPowers`: every power after every plain card (powers by value among themselves), jokers last. */
function holdValue(rank: Rank, config: RuleConfig): number {
  if (rank === "JOKER") return 200;
  const p = powerOf(rank, config);
  if (p === "reset" || p === "burn") return 150 + naturalValue(rank);
  return p === null ? naturalValue(rank) : 50 + naturalValue(rank);
}

function cardCount(state: GameState, seat: number): number {
  const s = state.seats[seat];
  return s.hand.length + s.faceUp.length + s.hole.length;
}

/** The next seat still in, from `from`, moving in `direction` (default: the table's current one). */
function nextSeatIn(state: GameState, from: number, direction: 1 | -1 = state.direction): number {
  const n = state.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + direction * k) % n) + n) % n;
    if (i !== from && !state.seats[i].out) return i;
  }
  return from;
}

/** A dial at 0 never rolls (so a zero dial is exactly the old behaviour); otherwise a chance. */
function roll(dial: number, random: () => number): boolean {
  return dial > 0 && random() < dial;
}

/**
 * Whether this bot answers the human's joker. Decided once per bot and game state (memoised on the
 * state object), so the scheduler asking twice (who acts, then what) cannot roll twice.
 */
const counterDecisions = new WeakMap<GameState, Map<number, boolean>>();
function willCounter(state: GameState, seat: number, rate: number, random: () => number): boolean {
  let perSeat = counterDecisions.get(state);
  if (!perSeat) {
    perSeat = new Map();
    counterDecisions.set(state, perSeat);
  }
  const known = perSeat.get(seat);
  if (known !== undefined) return known;
  const decided = roll(rate, random);
  perSeat.set(seat, decided);
  return decided;
}

/**
 * The card a bot with dials picks to play, or null to fall back to the plain policy. Pure choice
 * among `playable` (all legal), in this order: the joker (hold it, or hit the human with it), the
 * Ace that nominates the human, the reverse that sends a bad pile to the human, the highest plain
 * card when the human answers next.
 */
function dialPick(
  state: GameState, seat: number, playable: Card[], d: BotDifficulty, random: () => number, human: number,
): { pool: Card[]; pick: Card | null; single?: boolean } {
  const config = state.config;
  const humanIn = human !== seat && !!state.seats[human] && !state.seats[human].out;
  const nextAfter = nextSeatIn(state, seat);
  let pool = playable;

  if (state.pile.length >= BIG_PILE && roll(d.spendBigPile, random)) {
    const spend =
      pool.find((c) => c.rank === "JOKER") ?? pool.find((c) => c.rank !== "JOKER" && powerOf(c.rank, config) === "burn");
    if (spend) return { pool, pick: spend, single: spend.rank === "JOKER" };
  }

  const jokers = pool.filter((c) => c.rank === "JOKER");
  if (jokers.length > 0 && pool.length > jokers.length) {
    if (humanIn && nextAfter === human) {
      if (roll(d.holdJokers, random)) return { pool, pick: jokers[0] };
    } else if (roll(d.holdJokers, random)) {
      pool = pool.filter((c) => c.rank !== "JOKER");
    }
  }

  if (humanIn) {
    const aces = pool.filter((c) => c.rank !== "JOKER" && powerOf(c.rank, config) === "nominate");
    if (aces.length > 0 && roll(d.focusOnHuman, random)) return { pool, pick: aces[0] };

    const reverse = pool.find((c) => c.rank !== "JOKER" && powerOf(c.rank, config) === "reverse");
    if (reverse && nextAfter !== human && nextSeatIn(state, seat, state.direction === 1 ? -1 : 1) === human) {
      const top = effectiveTop(state.pile, config);
      const theirs = humanPlayable(state, human);
      const stuck = theirs !== null && theirs.every((x) => !canPlayRank(x.rank, state.pile, config));
      const bad = state.pile.length >= 4 || (top !== null && top !== "JOKER" && naturalValue(top) >= 11) || stuck;
      // One reverse card turns the table; a pair would cancel itself out.
      if (bad && roll(d.reverseToFeed, random)) return { pool, pick: reverse, single: true };
    }

    if (nextAfter === human && roll(d.forcePickUp, random)) {
      const forcing = hardestFor(state, human, pool, true);
      if (forcing) return { pool, pick: forcing };
    }

    if (nextAfter === human && roll(d.avoidFeeding, random)) {
      const hard = hardestFor(state, human, pool);
      if (hard) return { pool, pick: hard };
    }
  }
  return { pool, pick: null };
}

/**
 * Whether the dials read the human's hand when they aim a play. They always see the table cards
 * (public). With this on, a bot that aims also knows the human's hand, as a hard computer
 * opponent does; off, it aims only once the human is down to their face-up cards. One switch, in
 * one place: see docs/superpowers/specs/2026-11-19-journey-engine-notes.md.
 */
export const AIM_READS_HAND = true;

/** The cards the human plays from next: their hand (only when `AIM_READS_HAND`), else their table cards; null when unknown. */
function humanPlayable(state: GameState, human: number): Card[] | null {
  const h = state.seats[human];
  if (h.hand.length > 0) return AIM_READS_HAND ? h.hand : null;
  return h.faceUp.length > 0 ? h.faceUp : null;
}

/**
 * The play that leaves the human the fewest cards they can play next (an "easy follow-up" is what a
 * low play leaves them). Ties go to the plain policy's own order (lowest dump value). A skip or a
 * reverse sends the turn past the human, so they are never an answer to "who is hit". A burn clears
 * the pile and so frees the human. Null when nothing is known about what the human holds.
 */
function hardestFor(state: GameState, human: number, pool: Card[], onlyForcing = false): Card | null {
  const theirs = humanPlayable(state, human);
  if (!theirs) return null;
  const config = state.config;
  let best: { card: Card; options: number } | null = null;
  const seen = new Set<Rank>();
  for (const c of pool) {
    if (c.rank === "JOKER" || seen.has(c.rank)) continue;
    seen.add(c.rank);
    const p = powerOf(c.rank, config);
    if (p === "skip" || p === "reverse") continue;
    const played = pool.filter((x) => x.rank === c.rank);
    const options =
      p === "burn"
        ? theirs.length
        : p === "nominate"
          ? theirs.filter((x) => answersNomination(x.rank, config)).length
          : theirs.filter((x) => canPlayRank(x.rank, [...state.pile, ...played], config)).length;
    if (
      !best ||
      options < best.options ||
      (options === best.options && dumpValue(c.rank, config) < dumpValue(best.card.rank, config))
    ) {
      best = { card: c, options };
    }
  }
  if (onlyForcing && best && best.options > 0) return null;
  return best ? best.card : null;
}

export function botMove(state: GameState, seat: number, options: BotOptions = {}): Action | null {
  const seatState = state.seats[seat];
  if (!seatState) return null;
  const legal = legalActions(state, seatState.playerId);
  const d = options.difficulty;
  const random = options.random ?? Math.random;
  const human = options.humanSeat ?? 0;

  // Out-of-turn windows (Spec 2a/2b): act when this non-active bot is eligible.
  if (state.steal) {
    // "drawn" (DEV-1172): the bot drew a card of the rank it just played and adds it.
    if ((state.steal.kind === "fourKind" || state.steal.kind === "drawn") && legal.stealCardIds.length > 0) {
      return { type: "stealFourKind", seat, cardIds: legal.stealCardIds, at: 0 };
    }
    if (state.steal.kind === "counterEight" && legal.counterEightCardIds.length > 0) {
      return { type: "counterEight", seat, cardIds: legal.counterEightCardIds, at: 0 };
    }
  }

  switch (state.phase) {
    case "swap":
      return legal.canLockSwap ? { type: "lockSwap", seat } : null;

    case "aceNomination": {
      // Self-nomination is legal but self-sabotage — bots only ever point at opponents.
      const opponents = legal.nominationTargets.filter((i) => i !== seat);
      const choices = opponents.length > 0 ? opponents : legal.nominationTargets;
      if (choices.length === 0) return null;
      if (d && choices.includes(human) && roll(d.focusOnHuman, random)) {
        return { type: "nominate", seat, targetSeat: human };
      }
      const target = choices.reduce(
        (best, i) => (cardCount(state, i) < cardCount(state, best) ? i : best),
        choices[0],
      );
      return { type: "nominate", seat, targetSeat: target };
    }

    case "jokerStandoff": {
      if (d) {
        // With dials a bot answers a joker the human threw, at the dial's rate; any other joker
        // is left alone, as it always was.
        const chain = state.interrupt?.kind === "joker" ? state.interrupt.chain : [];
        const humanThrew = chain[chain.length - 1] === human;
        if (legal.counterJokerCardIds.length > 0 && humanThrew && willCounter(state, seat, d.jokerCounterRate, random)) {
          return { type: "counterJoker", seat, cardId: legal.counterJokerCardIds[0] };
        }
        return null;
      }
      return legal.counterJokerCardIds.length > 0
        ? { type: "counterJoker", seat, cardId: legal.counterJokerCardIds[0] }
        : null; // no counter → eats when the window resolves
    }

    case "slapWindow":
      return null; // basic bots never slap (a wrong slap self-penalizes)

    case "stupidTax": {
      if (!state.stupidTax || state.stupidTax.winnerSeat !== seat) return null;
      const shithead = state.seats[state.stupidTax.shitheadSeat];
      const quality = (rank: Rank) => TAX_ORDER.indexOf(rank);
      // take the shithead's best visible (face-up) card; bots never gamble a hole
      let takeIndex = 0;
      shithead.faceUp.forEach((card, i) => {
        if (quality(card.rank) < quality(shithead.faceUp[takeIndex].rank)) takeIndex = i;
      });
      // give the bot's worst own card: hand first (preferred to keep table cards), else face-up
      const giveZone: "hand" | "faceUp" = seatState.hand.length > 0 ? "hand" : "faceUp";
      const giveArr = seatState[giveZone];
      let giveIndex = 0;
      giveArr.forEach((card, i) => {
        if (quality(card.rank) > quality(giveArr[giveIndex].rank)) giveIndex = i;
      });
      return { type: "stupidTaxSwap", seat, takeZone: "faceUp", takeIndex, giveZone, giveIndex, at: 0 };
    }

    case "turn": {
      if (state.activeSeat !== seat) return null;
      if (legal.canBlindFlip) {
        if (d && roll(d.luckyFlip, random)) {
          const good = seatState.hole.findIndex((c) => c.rank === "JOKER" || canPlayRank(c.rank, state.pile, state.config));
          if (good > 0) return { type: "blindFlip", seat, holeIndex: good };
        }
        return { type: "blindFlip", seat, holeIndex: 0 };
      }
      if (legal.playableCardIds.length > 0) {
        const zone = currentZone(seatState);
        const source = zone === "hand" ? seatState.hand : seatState.faceUp;
        const playable = source.filter((c) => legal.playableCardIds.includes(c.id));
        const dialed = d ? dialPick(state, seat, playable, d, random, human) : null;
        const pool = dialed ? dialed.pool : playable;
        const value = d && roll(d.holdPowers, random) ? holdValue : dumpValue;
        // Preserve tactical picks. On easier tables bots sometimes spend a
        // card they would normally save to get out of trouble later.
        const chance = d?.spendEarlyChance ?? 0;
        const reserve = chance && pool.length > 1
          ? pool.find((c) => worthSaving(c.rank, state.config))
          : undefined;
        const pick =
          dialed?.pick ??
          (reserve && roll(chance, random) ? reserve : null) ??
          pool.reduce(
            (best, c) => (value(c.rank, state.config) < value(best.rank, state.config) ? c : best),
            pool[0],
          );
        // Jokers must be played one at a time (the engine rejects a multi-joker playCards).
        const cardIds = pick.rank === "JOKER"
          ? [pool.find((c) => c.rank === "JOKER")!.id]
          : dialed?.single
            ? [pick.id]
            : pool.filter((c) => c.rank === pick.rank).map((c) => c.id);
        return { type: "playCards", seat, cardIds };
      }
      return legal.canPickUp ? { type: "pickUpPile", seat } : null;
    }

    default:
      return null;
  }
}

/**
 * The swaps a bot with `swapWell` makes before locking in (DEV-1002): its best hand card (jokers, then the
 * `TAX_ORDER` of reset, burn, mirror, high cards) goes face-up in place of its worst face-up card, while that
 * improves the table. One roll per swap, so a dial under 1 stops early. A bot without the dial never swaps
 * and the random source is not touched.
 */
export function botSwaps(state: GameState, seat: number, options: BotOptions = {}): Action[] {
  const d = options.difficulty;
  if (!d || d.swapWell <= 0) return [];
  const random = options.random ?? Math.random;
  const me = state.seats[seat];
  if (!me || me.lockedSwap) return [];
  const q = (rank: Rank): number => TAX_ORDER.indexOf(rank);
  const hand = [...me.hand];
  const up = [...me.faceUp];
  const plan: Action[] = [];
  for (;;) {
    const bestHand = hand.reduce<number>((b, c, i) => (b < 0 || q(c.rank) < q(hand[b].rank) ? i : b), -1);
    const worstUp = up.reduce<number>((w, c, i) => (w < 0 || q(c.rank) > q(up[w].rank) ? i : w), -1);
    if (bestHand < 0 || worstUp < 0 || q(hand[bestHand].rank) >= q(up[worstUp].rank)) break;
    if (!roll(d.swapWell, random)) break;
    plan.push({ type: "swapCards", seat, handCardId: hand[bestHand].id, faceUpCardId: up[worstUp].id });
    [hand[bestHand], up[worstUp]] = [up[worstUp], hand[bestHand]];
  }
  return plan;
}

/**
 * Locks every bot seat that has not locked yet, after its `botSwaps` (the practice hook and the simulator:
 * bots never wait in the swap phase). Without `swapWell` this is exactly the old lock-only behaviour.
 */
export function prelockBots(state: GameState, botSeats: readonly number[], options: BotOptions = {}): GameState {
  let s = state;
  for (const seat of botSeats) {
    if (s.phase !== "swap" || !s.seats[seat] || s.seats[seat].lockedSwap) continue;
    for (const swap of botSwaps(s, seat, options)) {
      const r = applyAction(s, swap);
      if (!isViolation(r)) s = r.state;
    }
    const r = applyAction(s, { type: "lockSwap", seat });
    if (!isViolation(r)) s = r.state;
  }
  return s;
}
