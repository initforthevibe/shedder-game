import { chooseTrick, preferredFlip } from "./trickPolicy";
import { playTrick, storyAction, type StoryState } from "./trickPlay";
import type { Trick } from "./tricks";
import { applyAction, createGame, isViolation, legalActions, naturalValue, powerOf, TAX_ORDER } from "@/engine";
import type { Action, GameState, PowerUpGrant, Rank, RuleConfig } from "@/engine";
import { botSwaps } from "@/lib/game/botMove";
import { createBotPolicy } from "@/lib/game/botLoop";
import type { BotDifficulty } from "@/lib/game/botDifficulty";
import { botToAct } from "@/lib/game/botToAct";
import { hashSeed, seededRandom } from "./rand";

/**
 * Headless play: the practice scheduler without timers or React. Seat 0 ("you") is driven by a
 * plain reference policy; seats 1-3 are the practice bots, picked through `botToAct` / `botMove`
 * exactly as `usePracticeGame` does. Used by the win-rate harness and by the baseline tests.
 */

export const SIM_HUMAN = "you";
export const SIM_PLAYER_IDS = [SIM_HUMAN, "bot-1", "bot-2", "bot-3"];

/**
 * The swaps an average human makes before locking in: the best cards (jokers, 2, 10, 5, then high
 * ones, `TAX_ORDER`) go face-up on the table, the weakest into the hand to be dumped first. Practice
 * bots never swap, so this is the skill gap between a regular player and the bots.
 */
export function swapPlan(state: GameState): Action[] {
  const me = state.seats[0];
  const q = (rank: Rank): number => TAX_ORDER.indexOf(rank);
  const hand = [...me.hand];
  const up = [...me.faceUp];
  const plan: Action[] = [];
  for (;;) {
    const bestHand = hand.reduce<number>((b, c, i) => (b < 0 || q(c.rank) < q(hand[b].rank) ? i : b), -1);
    const worstUp = up.reduce<number>((w, c, i) => (w < 0 || q(c.rank) > q(up[w].rank) ? i : w), -1);
    if (bestHand < 0 || worstUp < 0 || q(hand[bestHand].rank) >= q(up[worstUp].rank)) break;
    plan.push({ type: "swapCards", seat: 0, handCardId: hand[bestHand].id, faceUpCardId: up[worstUp].id });
    [hand[bestHand], up[worstUp]] = [up[worstUp], hand[bestHand]];
  }
  return plan;
}

/** The pile size at which an average human spends a joker or a burn card on it. */
export const BIG_PILE = 5;

/**
 * "plain": the spec's reference human. "average": the same plus the two habits any regular player
 * has and a bot lacks: spend a joker (the next player eats the pile) or a burn card (the pile is
 * gone, you go again) when the pile is big (`BIG_PILE`), instead of holding it to the very end.
 * (Taking steal windows is a separate option, `humanSteals`.)
 */
export type HumanSkill = "plain" | "average";

/**
 * The reference human: a plain legal-move player. Locks the swap as dealt, plays the lowest
 * legal plain card (all of that rank), then a power card, then a joker; picks up when it must;
 * answers a joker thrown at the table with its own when it can; nominates the opponent with the
 * fewest cards; never slaps and never steals.
 */
export function referenceHuman(state: GameState, skill: HumanSkill = "plain"): Action | null {
  const seat = 0;
  const me = state.seats[seat];
  const legal = legalActions(state, SIM_HUMAN);
  switch (state.phase) {
    case "swap":
      return legal.canLockSwap ? { type: "lockSwap", seat } : null;
    case "aceNomination": {
      const targets = legal.nominationTargets.filter((i) => i !== seat);
      if (legal.nominationTargets.length === 0) return null;
      const pool = targets.length > 0 ? targets : legal.nominationTargets;
      const count = (i: number) => state.seats[i].hand.length + state.seats[i].faceUp.length + state.seats[i].hole.length;
      const target = pool.reduce((best, i) => (count(i) < count(best) ? i : best), pool[0]);
      return { type: "nominate", seat, targetSeat: target };
    }
    case "jokerStandoff":
      // A Joker Blocker (power-up, DEV-1165) is always spent when the human would eat; without one
      // `canBlockJoker` is false and nothing changes.
      if (legal.canBlockJoker) return { type: "blockJoker", seat };
      return legal.counterJokerCardIds.length > 0
        ? { type: "counterJoker", seat, cardId: legal.counterJokerCardIds[0] }
        : null;
    case "turn": {
      if (state.activeSeat !== seat) return null;
      if (legal.canBlindFlip) return { type: "blindFlip", seat, holeIndex: 0 };
      if (legal.playableCardIds.length > 0) {
        const zone = me.hand.length > 0 ? me.hand : me.faceUp;
        const playable = zone.filter((c) => legal.playableCardIds.includes(c.id));
        const rank = (r: Rank): number => {
          if (r === "JOKER") return 100;
          return powerOf(r, state.config) === null ? naturalValue(r) : 50 + naturalValue(r);
        };
        let lowest = playable.reduce((best, c) => (rank(c.rank) < rank(best.rank) ? c : best), playable[0]);
        if (skill === "average" && state.pile.length >= BIG_PILE) {
          const spend =
            playable.find((c) => c.rank === "JOKER") ??
            playable.find((c) => c.rank !== "JOKER" && powerOf(c.rank, state.config) === "burn");
          if (spend) lowest = spend;
        }
        const cardIds =
          lowest.rank === "JOKER" ? [lowest.id] : playable.filter((c) => c.rank === lowest.rank).map((c) => c.id);
        return { type: "playCards", seat, cardIds };
      }
      // An Extra Draw (power-up) is always spent before picking up; `canExtraDraw` is false without one.
      if (legal.canExtraDraw) return { type: "extraDraw", seat };
      return legal.canPickUp ? { type: "pickUpPile", seat } : null;
    }
    default:
      return null;
  }
}

export interface SimResult {
  /** True when the human finished first. */
  humanWon: boolean;
  story?: StoryState["tricks"];
  humanGrant?: import("@/engine").PowerUpState;
  finishedOrder: string[];
  /** Every applied action as a compact string (for baseline comparison). */
  moves: string[];
  /** False when the game did not finish (a stall: a bug, never expected). */
  finished: boolean;
  /** How many bot moves the engine refused. Always 0: a bot only ever proposes legal moves. */
  botViolations: number;
  /** How often each engine event type happened (DEV-714: to check that a format exercises the rules). */
  eventCounts: Record<string, number>;
  /** How many times `breakLoops` changed the human's move (0 when off). */
  loopsBroken: number;
}

/** A position, as far as the next move is concerned (card ids per zone, the pile, whose turn). */
function positionKey(s: GameState): string {
  const ids = (cards: readonly { id: string }[]) => cards.map((c) => c.id).sort().join(",");
  return [
    s.phase,
    s.activeSeat,
    s.direction,
    s.drawPile.length,
    ids(s.pile),
    s.seats.map((x) => `${ids(x.hand)}|${ids(x.faceUp)}|${x.hole.length}`).join("/"),
  ].join("#");
}

/** Every distinct move the human could make on its turn: each playable rank (or one joker), or picking up. */
function turnAlternatives(state: GameState): Action[] {
  const seat = 0;
  const me = state.seats[seat];
  const legal = legalActions(state, SIM_HUMAN);
  const zone = me.hand.length > 0 ? me.hand : me.faceUp;
  const playable = zone.filter((c) => legal.playableCardIds.includes(c.id));
  const byRank = new Map<string, string[]>();
  for (const c of playable) {
    if (c.rank === "JOKER") byRank.set(`J:${c.id}`, [c.id]);
    else byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c.id]);
  }
  const out: Action[] = [...byRank.values()].map((cardIds) => ({ type: "playCards", seat, cardIds }));
  if (legal.canPickUp) out.push({ type: "pickUpPile", seat });
  return out;
}

export interface SimOptions {
  config: RuleConfig;
  seed: string;
  /** Changes the dealt state before play (a boss edge, DEV-1002). */
  setup?: (state: GameState) => GameState;
  maxSteps?: number;
  /** The bots' dials; undefined plays today's practice bots. */
  difficulty?: BotDifficulty;
  /** The bots' random source for the dials. Default: seeded from `seed`. */
  random?: () => number;
  /**
   * Chance the reference human grabs an open steal / counter-eight window before the bots do
   * (the bots wait 1.4 to 2.4 s, a window lasts 3 s). Default 0: never.
   */
  humanSteals?: number;
  /** The reference human's skill. Default "plain". */
  humanSkill?: HumanSkill;
  /** Stop as soon as someone is out first: the human's win is known then. Default false. */
  stopAtFirstOut?: boolean;
  /**
   * The seats (DEV-714): the human first, then 1 to 3 bots. Default `SIM_PLAYER_IDS` (you and three
   * bots), which keeps every recorded baseline unchanged.
   */
  playerIds?: readonly string[];
  /**
   * DEV-714: when the human is to move in a position the game has already been in twice, play a
   * different legal move (seeded). Two fixed policies can pass the same cards back and forth for
   * ever (seen in 1v1: a pair of Aces nominated back and forth with the draw pile empty); a real
   * player would not. Default false, which keeps every recorded baseline unchanged.
   */
  breakLoops?: boolean;
  /** DEV-1165: journey power-ups given to the human seat (seat 0) at the deal. Default none. */
  powerUps?: PowerUpGrant;
  equipped?: readonly Trick[];
}

const compact = (a: Action): string => JSON.stringify({ ...a, at: undefined });

export function playGame(opts: SimOptions): SimResult {
  const { config, seed, maxSteps = 1500, difficulty, humanSteals = 0, humanSkill = "plain", stopAtFirstOut = false } = opts;
  const random = opts.random ?? seededRandom(hashSeed(`bots:${seed}`));
  const humanRandom = seededRandom(hashSeed(`human:${seed}`));
  const bots = createBotPolicy();
  const botOptions = { difficulty, random };
  let clock = 1_000_000;
  const playerIds = opts.playerIds ?? SIM_PLAYER_IDS;
  let s: StoryState = createGame({
    seed,
    playerIds: [...playerIds],
    config,
    now: clock,
    ...(opts.powerUps ? { powerUps: { 0: opts.powerUps } } : {}),
  });
  if (opts.setup) s = opts.setup(s);
  const moves: string[] = [];
  const eventCounts: Record<string, number> = {};
  const seen = new Map<string, number>();
  const loopRandom = seededRandom(hashSeed(`loops:${seed}`));
  let loopsBroken = 0;
  let botViolations = 0;

  const apply = (a: Action): boolean => {
    const stamped: Action = "at" in a && a.at ? a : { ...a, at: ++clock };
    const r = opts.equipped ? storyAction(s, stamped) : applyAction(s, stamped);
    if (isViolation(r)) return false;
    bots.remember(s, a);
    s = r.state;
    for (const e of r.events) eventCounts[e.type] = (eventCounts[e.type] ?? 0) + 1;
    moves.push(compact(a));
    return true;
  };

  for (let i = 0; i < maxSteps && s.phase !== "finished"; i++) {
    if (stopAtFirstOut && s.finishedOrder.length > 0) break;
    if (opts.equipped && (s.phase === "swap" || (s.phase === "turn" && s.activeSeat === 0))) {
      const move = chooseTrick(s, opts.equipped);
      if (move) {
        const r = playTrick(s, opts.equipped, move, ++clock);
        if (isViolation(r)) throw new Error(r.error);
        s = r.state;
        for (const e of r.events) eventCounts[e.type] = (eventCounts[e.type] ?? 0) + 1;
        moves.push(JSON.stringify(move));
        continue;
      }
    }
    // Bots lock in as in the practice hook; the human too (as dealt).
    if (s.phase === "swap") {
      if (humanSkill === "average") for (const swap of swapPlan(s)) apply(swap);
      if (!s.seats[0].lockedSwap) apply({ type: "lockSwap", seat: 0 });
      // Bots swap (with `swapWell`) and lock as in the practice hook.
      for (let seat = 1; seat < s.seats.length; seat++) {
        if (s.seats[seat].lockedSwap) continue;
        for (const swap of botSwaps(s, seat, botOptions)) apply(swap);
        apply({ type: "lockSwap", seat });
      }
      continue;
    }
    if (humanSteals > 0 && s.steal) {
      const la = legalActions(s, SIM_HUMAN);
      if (la.stealCardIds.length > 0 && humanRandom() < humanSteals) {
        if (apply({ type: "stealFourKind", seat: 0, cardIds: la.stealCardIds, at: clock + 1 })) continue;
      } else if (la.counterEightCardIds.length > 0 && humanRandom() < humanSteals) {
        if (apply({ type: "counterEight", seat: 0, cardIds: la.counterEightCardIds, at: clock + 1 })) continue;
      }
    }
    const botSeat = botToAct(s, botOptions);
    if (botSeat !== null) {
      const action = bots.choose(s, botSeat, botOptions);
      if (action) {
        if (apply(action)) continue;
        botViolations++; // the engine refused a bot's move: a bug in the bot policy
      }
    }
    let human = referenceHuman(s, humanSkill);
    if (opts.equipped && human?.type === "blindFlip") human.holeIndex = preferredFlip(s);
    if (opts.breakLoops && human && s.phase === "turn" && s.activeSeat === 0) {
      const key = positionKey(s);
      const times = (seen.get(key) ?? 0) + 1;
      seen.set(key, times);
      if (times > 2) {
        const usual = compact(human);
        const others = turnAlternatives(s).filter((a) => compact(a) !== usual);
        if (others.length > 0) {
          human = others[Math.floor(loopRandom() * others.length)];
          loopsBroken++;
        }
      }
    }
    if (human && apply(human)) continue;
    // Nobody can act: let the nearest window run out.
    const deadlines = [s.interrupt?.deadline ?? 0, s.steal?.deadline ?? 0, s.turnDeadline].filter((d) => d > 0);
    if (deadlines.length === 0) break;
    clock = Math.max(clock, Math.min(...deadlines));
    if (!apply({ type: "resolveDeadline", at: clock })) break;
  }

  const finished = s.phase === "finished" || (stopAtFirstOut && s.finishedOrder.length > 0);
  return { ...(opts.equipped ? { story: s.tricks, humanGrant: s.powerUps?.[0] } : {}), humanWon: s.finishedOrder[0] === SIM_HUMAN, finishedOrder: s.finishedOrder, moves, finished, botViolations, eventCounts, loopsBroken };
}
