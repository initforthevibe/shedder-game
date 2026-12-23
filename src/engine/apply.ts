import { canPlayRank, currentZone } from "./cards";
import { answersNomination, isPlain, jokerCount, naturalValue, powerOf, tableLocked } from "./powers";
import { extraDrawAllowed } from "./extraDraw";
import { pointsFor } from "./scoring";
import { randInt } from "./rng";
import type {
  Action, ApplyResult, Card, GameEvent, GameResult, GameState, Rank, RuleViolation,
} from "./types";

function now(a: { at?: number }): number {
  return a.at ?? 0;
}

/**
 * How long the table plays the reveal of a last face-down card (build-up plus pay-off, ms; the
 * client's `SHOWDOWN_SUSPENSE_MS + SHOWDOWN_PAYOFF_MS`, a test keeps them equal). Every device
 * holds its input for it, so the server pushes the turn clock and any window the flip opens back
 * by this much: nobody loses time to an animation (DEV-515).
 */
export const REVEAL_HOLD_MS = 4700;

function violation(error: string): RuleViolation {
  return { error };
}

/**
 * The only mutation path. Server contract:
 * - All deadline-bearing actions must carry `at` (server clock, ms). Replays are
 *   deterministic because `at` is part of the logged action.
 * - Settle expired windows ONLY via {type:"resolveDeadline"}; the exported
 *   resolveSlapWindow/resolveJokerStandoff helpers mutate without a version bump
 *   and exist for tests.
 * - Swap phase stores no deadline: a swap-phase resolveDeadline force-starts the
 *   game whenever timers.swapMs > 0. Servers must gate it behind their own timer
 *   and never forward client pokes during swap.
 * - timers.slapMs and timers.jokerMs must be > 0 (a 0 deadline makes the window
 *   unresolvable); timers.nominationMs = 0 means an AFK nominator stalls the
 *   game — servers should set it > 0.
 */
export function applyAction(state: GameState, action: Action): ApplyResult {
  const s: GameState = structuredClone(state);
  const events: GameEvent[] = [];
  let err: RuleViolation | null = null;
  // A flip of the player's last face-down card (nothing else left, counted before the flip).
  const flipper = action.type === "blindFlip" ? state.seats[action.seat] : undefined;
  const lastCardFlip =
    !!flipper && flipper.hand.length === 0 && flipper.faceUp.length === 0 && flipper.hole.length === 1;
  // The steal window is consumed by stealFourKind/counterEight and expired by resolveDeadline;
  // every other action supersedes it (the player acted / the pile changed).
  if (action.type !== "stealFourKind" && action.type !== "counterEight" && action.type !== "resolveDeadline") {
    s.steal = null;
  }
  switch (action.type) {
    case "swapCards": err = doSwapCards(s, action); break;
    case "lockSwap": err = doLockSwap(s, action, events); break;
    case "playCards": err = doPlayCards(s, action, events); break;
    case "pickUpPile": err = doPickUpPile(s, action, events); break;
    case "blindFlip": err = doBlindFlip(s, action, events); break;
    case "nominate": err = doNominate(s, action, events); break;
    case "counterJoker": err = doCounterJoker(s, action, events); break;
    case "acceptJoker": err = doAcceptJoker(s, action, events); break;
    case "blockJoker": err = doBlockJoker(s, action, events); break;
    case "extraDraw": err = doExtraDraw(s, action, events); break;
    case "slap": err = doSlap(s, action, events); break;
    case "forceStartSwap": err = doForceStartSwap(s, events); break;
    case "resolveDeadline": err = doResolveDeadline(s, action, events); break;
    case "stealFourKind": err = doStealFourKind(s, action, events); break;
    case "counterEight": err = doCounterEight(s, action, events); break;
    case "stupidTaxSwap": err = doStupidTaxSwap(s, action, events); break;
    default:
      err = violation("unknown action type");
  }
  if (err) return err;
  // A free draw does not restart the turn clock.
  if (s.phase === "turn" && s.config.timers.turnMs > 0 && action.type !== "extraDraw") {
    s.turnDeadline = (("at" in action && action.at) || 0) + s.config.timers.turnMs;
  }
  if (lastCardFlip) {
    if (s.turnDeadline > 0) s.turnDeadline += REVEAL_HOLD_MS;
    if (s.interrupt && s.interrupt.deadline > 0) s.interrupt.deadline += REVEAL_HOLD_MS;
  }
  s.version += 1;
  return { state: s, events };
}

// ---- swap phase ----

function doSwapCards(
  s: GameState,
  a: { seat: number; handCardId: string; faceUpCardId: string },
): RuleViolation | null {
  if (s.phase !== "swap") return violation("not in swap phase");
  const seat = s.seats[a.seat];
  if (!seat) return violation("no such seat");
  if (seat.lockedSwap) return violation("swap already locked");
  const h = seat.hand.findIndex((c) => c.id === a.handCardId);
  const f = seat.faceUp.findIndex((c) => c.id === a.faceUpCardId);
  if (h < 0 || f < 0) return violation("card not available to swap");
  [seat.hand[h], seat.faceUp[f]] = [seat.faceUp[f], seat.hand[h]];
  return null;
}

function beginPlay(s: GameState, events: GameEvent[]): void {
  s.phase = "turn";
  s.activeSeat = chooseStartingSeat(s);
  events.push({ type: "GAME_STARTED", startingSeat: s.activeSeat });
}

function doLockSwap(s: GameState, a: { seat: number }, events: GameEvent[]): RuleViolation | null {
  if (s.phase !== "swap") return violation("not in swap phase");
  const seat = s.seats[a.seat];
  if (!seat) return violation("no such seat");
  if (seat.lockedSwap) return violation("already locked");
  seat.lockedSwap = true;
  events.push({ type: "SWAP_LOCKED", seat: a.seat });
  if (s.seats.every((x) => x.lockedSwap)) {
    beginPlay(s, events);
  }
  return null;
}

function doForceStartSwap(s: GameState, events: GameEvent[]): RuleViolation | null {
  if (s.phase !== "swap") return violation("not in swap phase");
  for (let i = 0; i < s.seats.length; i++) {
    if (!s.seats[i].lockedSwap) {
      s.seats[i].lockedSwap = true;
      events.push({ type: "SWAP_LOCKED", seat: i });
    }
  }
  beginPlay(s, events);
  return null;
}

/** Suit order for the starting card, low to high (owner's rule 2026-11-15): Clubs, Diamonds, Hearts, Spades. */
const START_SUIT: Record<string, number> = { C: 0, D: 1, H: 2, S: 3 };

/**
 * The player holding the lowest plain card (no power, not a joker) in hand starts: by natural
 * value, then by suit, Clubs lowest. With the standard powers that is a 3, and the 3 of clubs
 * always starts when someone holds it; with the mirror on the 3 it is a 4, and so on up through the
 * plain ranks. Only identical cards (two decks) tie; the seeded rng breaks that.
 */
function chooseStartingSeat(s: GameState): number {
  let best = Infinity;
  let candidates: number[] = [];
  for (let i = 0; i < s.seats.length; i++) {
    for (const card of s.seats[i].hand) {
      if (!isPlain(card.rank, s.config)) continue;
      const key = naturalValue(card.rank) * 10 + (START_SUIT[card.suit] ?? 0);
      if (key < best) { best = key; candidates = [i]; }
      else if (key === best && !candidates.includes(i)) candidates.push(i);
    }
  }
  if (candidates.length === 0) candidates = s.seats.map((_, i) => i);
  const r = randInt(s.rngState, candidates.length);
  s.rngState = r.state;
  return candidates[r.value];
}

// ---- turn phase (Tasks 7-10 replace these stubs) ----

function requireTurn(s: GameState, seatIdx: number): RuleViolation | null {
  if (s.phase !== "turn") return violation("not in turn phase");
  if (!s.seats[seatIdx]) return violation("no such seat");
  if (s.activeSeat !== seatIdx) return violation("not your turn");
  if (s.seats[seatIdx].out) return violation("player is already out");
  return null;
}

function nextActiveSeatFrom(s: GameState, from: number): number {
  const total = s.seats.length;
  let i = from;
  for (let steps = 0; steps < total; steps++) {
    i = (i + s.direction + total) % total;
    if (!s.seats[i].out) return i;
  }
  throw new Error("no active seat found");
}

function advanceTurn(s: GameState): void {
  if (s.phase === "finished") return;
  s.activeSeat = nextActiveSeatFrom(s, s.activeSeat);
}

/** Refills the hand to three from the draw pile; returns the cards drawn. */
function drawToThree(s: GameState, seatIdx: number): Card[] {
  const seat = s.seats[seatIdx];
  const drawn: Card[] = [];
  while (s.drawPile.length > 0 && seat.hand.length < 3) {
    const card = s.drawPile.pop()!;
    seat.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

function topFourSameRank(pile: GameState["pile"]): boolean {
  if (pile.length < 4) return false;
  const r = pile[pile.length - 1].rank;
  return pile.slice(-4).every((c) => c.rank === r);
}

function topRun(pile: GameState["pile"]): { rank: Rank; count: number } | null {
  if (pile.length === 0) return null;
  const rank = pile[pile.length - 1].rank;
  let count = 0;
  for (let i = pile.length - 1; i >= 0 && pile[i].rank === rank; i--) count++;
  return { rank, count };
}

/** Cards a seat can currently play from (hand until empty, then face-up; never blind hole). */
function playableZone(seat: GameState["seats"][number]): Card[] {
  if (seat.hand.length > 0) return seat.hand;
  if (seat.faceUp.length > 0) return seat.faceUp;
  return [];
}

function stealEligible(s: GameState, seatIdx: number, rank: Rank, need: number): boolean {
  if (seatIdx === s.activeSeat) return false;
  const seat = s.seats[seatIdx];
  if (seat.out) return false;
  return playableZone(seat).filter((c) => c.rank === rank).length >= need;
}

/**
 * Open a four-of-a-kind steal window if the toggle is on and a holder exists; failing that, the
 * actor's private drawn-card window (DEV-1172) when their refill draw matched the top rank.
 * Always clears first.
 */
function maybeOpenStealWindow(
  s: GameState, events: GameEvent[], atMs: number, actorSeat: number, drawn: Card[] = [],
): void {
  s.steal = null;
  if (s.phase !== "turn") return;
  const run = topRun(s.pile);
  if (!run || run.count < 1 || run.count > 3) return;

  // Counter-8 (with the skip card, wherever Skip sits) takes priority for that rank when enabled
  // (subsumes the four-of-a-kind case for it).
  if (powerOf(run.rank, s.config) === "skip" && s.config.cards.counterEight) {
    const holder = s.seats.some(
      (seat, i) => i !== actorSeat && !seat.out && playableZone(seat).some((c) => c.rank === run.rank),
    );
    if (holder) {
      s.steal = { kind: "counterEight", deadline: atMs + s.config.timers.stealMs, actor: actorSeat };
      events.push({ type: "COUNTER_EIGHT_WINDOW_OPENED", deadline: s.steal.deadline });
    }
    return; // 8 with counterEight on: counter-8 window or nothing — never fall through to four-kind
  }

  // Four-of-a-kind steal (Spec 2a) for every other rank.
  if (!s.config.cards.fourKindSteal) return;
  const need = 4 - run.count;
  if (s.seats.some((_, i) => stealEligible(s, i, run.rank, need))) {
    s.steal = { kind: "fourKind", deadline: atMs + s.config.timers.stealMs, rank: run.rank, need };
    events.push({ type: "STEAL_WINDOW_OPENED", rank: run.rank, need, deadline: s.steal.deadline });
    return;
  }
  // Drawn-card quick play (DEV-1172). No event: the window is private to the drawer.
  if (run.rank === "JOKER" || powerOf(run.rank, s.config) === "skip") return; // a skip already moved the turn
  const matches = drawn.filter((c) => c.rank === run.rank);
  const actor = s.seats[actorSeat];
  if (matches.length === 0 || !actor || actor.out || actorSeat === s.activeSeat) return;
  s.steal = {
    kind: "drawn", deadline: atMs + s.config.timers.stealMs, rank: run.rank,
    seat: actorSeat, cardIds: matches.map((c) => c.id),
  };
}

function burnPile(s: GameState, bySeat: number, events: GameEvent[]): void {
  s.burned.push(...s.pile);
  s.pile = [];
  events.push({ type: "PILE_BURNED", bySeat });
}

export function computeResults(s: GameState): GameResult[] {
  const n = s.finishedOrder.length;
  return s.finishedOrder.map((playerId, idx) => ({
    playerId,
    position: idx + 1,
    points: pointsFor(idx + 1, n),
    wasShithead: idx === n - 1,
  }));
}

function checkOutAndFinish(s: GameState, seatIdx: number, events: GameEvent[]): void {
  const seat = s.seats[seatIdx];
  if (seat.out) return;
  if (seat.hand.length > 0 || seat.faceUp.length > 0 || seat.hole.length > 0) return;
  seat.out = true;
  s.finishedOrder.push(seat.playerId);
  events.push({ type: "PLAYER_OUT", seat: seatIdx, position: s.finishedOrder.length });
  const remaining = s.seats.filter((x) => !x.out);
  if (remaining.length === 1) {
    s.finishedOrder.push(remaining[0].playerId); // the Shithead
    s.phase = "finished";
    events.push({ type: "GAME_FINISHED", results: computeResults(s) });
  }
}

/** Shared post-play resolution: burns, draw, out-check, turn advance. */
function resolveAfterPlay(
  s: GameState, seatIdx: number, played: Card[], events: GameEvent[], atMs: number,
): void {
  const rank = played[0].rank;
  let goAgain = false;
  let skips = 0;
  let burned = false;
  if (topFourSameRank(s.pile)) {
    burnPile(s, seatIdx, events); // four-of-a-kind: card effects do not fire
    goAgain = true;
    burned = true;
  } else if (powerOf(rank, s.config) === "burn") {
    burnPile(s, seatIdx, events);
    goAgain = true;
    burned = true;
  } else {
    // direction changes first, then skips count in the new direction
    let reversals = 0;
    if (powerOf(rank, s.config) === "reverse" && played.length % 2 === 1) reversals++;
    if (s.config.prison.reverseOnDoubles && played.length === 2) reversals++;
    if (reversals % 2 === 1) {
      s.direction = s.direction === 1 ? -1 : 1;
      events.push({ type: "DIRECTION_REVERSED" });
    }
    if (powerOf(rank, s.config) === "skip") {
      skips = played.length; // max 3 in practice: four 8s burned above
      events.push({ type: "PLAYERS_SKIPPED", count: skips });
    }
  }
  // Slap window: when a burn opens the window, defer draw/out-check to resolution
  // so the draw pile is available for the penalty card.
  if (burned && s.config.prison.slap) {
    s.phase = "slapWindow";
    s.interrupt = {
      kind: "slap",
      deadline: atMs + s.config.timers.slapMs,
      taps: [],
      resumeSeat: seatIdx,
      resumeGoAgain: true, // burner always goes again unless out (checked at resolution)
    };
    events.push({ type: "SLAP_WINDOW_OPENED", deadline: s.interrupt.deadline });
    return;
  }
  // draw first; defer out-check when a joker standoff is about to open (thrower's fate is
  // decided at resolution — a counter can make them eat the pile even if their hand is empty)
  const drawn = drawToThree(s, seatIdx);
  const opensStandoff = !burned && rank === "JOKER" && jokerCount(s.config) > 0;
  if (!opensStandoff) {
    checkOutAndFinish(s, seatIdx, events);
    if (s.phase === "finished") return;
  }
  // Ace nomination: fires when not burned (four of them burn instead) and the rank has the
  // nominate power, however many were played. Also when they took the player out (owner's rule
  // 2026-11-15): they still pick who answers, among the players still in (the game has not
  // finished, checked above).
  if (!burned && powerOf(rank, s.config) === "nominate") {
    s.phase = "aceNomination";
    s.interrupt = {
      kind: "nomination",
      nominator: seatIdx,
      deadline: s.config.timers.nominationMs > 0 ? atMs + s.config.timers.nominationMs : 0,
    };
    return; // no turn advance: the nominate action (or its deadline) moves the turn
  }
  // Joker standoff (SA): fires when not burned and toggle is on
  if (!burned && rank === "JOKER" && jokerCount(s.config) > 0) {
    const seatObj = s.seats[seatIdx];
    const throwerWouldGoOut =
      seatObj.hand.length + seatObj.faceUp.length + seatObj.hole.length === 0;
    const tableWasEmpty = s.pile.length === played.length; // only the joker(s) just played
    if (throwerWouldGoOut && !tableWasEmpty) {
      // Rule 2: can't go out by throwing a joker on a non-empty pile — eat it, stay in.
      burnTopJokers(s);
      const count = s.pile.length;
      seatObj.hand.push(...s.pile);
      s.pile = [];
      events.push({ type: "JOKER_EATEN", victimSeat: seatIdx, count });
      advanceTurn(s);
      return;
    }
    if (throwerWouldGoOut && tableWasEmpty) {
      // Rules 3–5: empty table → go out; the joker burns.
      burnTopJokers(s);
      checkOutAndFinish(s, seatIdx, events);
      if (s.phase === "finished") return; // Rule 5: heads-up win (one opponent left)
      advanceTurn(s);                      // Rule 4: would-be eat-target...
      events.push({ type: "PLAYERS_SKIPPED", count: 1 });
      advanceTurn(s);                      // ...is skipped (nothing to eat)
      return;
    }
    // Normal standoff (the thrower still has cards).
    const target = nextActiveSeatFrom(s, seatIdx);
    s.phase = "jokerStandoff";
    s.interrupt = { kind: "joker", chain: [seatIdx], deadline: atMs + s.config.timers.jokerMs };
    events.push({ type: "JOKER_THROWN", bySeat: seatIdx, targetSeat: target });
    return;
  }
  const resumeGoAgain = goAgain && !s.seats[seatIdx].out;
  if (!resumeGoAgain) {
    advanceTurn(s);
    for (let k = 0; k < skips; k++) advanceTurn(s);
  }
  maybeOpenStealWindow(s, events, atMs, seatIdx, drawn);
}

function doNominate(
  s: GameState, a: { seat: number; targetSeat: number; at?: number }, events: GameEvent[],
): RuleViolation | null {
  if (s.phase !== "aceNomination" || s.interrupt?.kind !== "nomination") {
    return violation("no nomination pending");
  }
  if (s.interrupt.nominator !== a.seat) return violation("only the Ace player nominates");
  const target = s.seats[a.targetSeat];
  if (!target || target.out) return violation("invalid nomination target"); // self-nomination is allowed
  s.interrupt = null;
  s.phase = "turn";
  s.activeSeat = a.targetSeat;
  s.mustAnswerNomination = true;
  events.push({ type: "NOMINATED", bySeat: a.seat, targetSeat: a.targetSeat });
  return null;
}

function doCounterJoker(
  s: GameState, a: { seat: number; cardId: string; at?: number }, events: GameEvent[],
): RuleViolation | null {
  if (s.phase !== "jokerStandoff" || s.interrupt?.kind !== "joker") {
    return violation("no joker standoff in progress");
  }
  const chain = s.interrupt.chain;
  const seatObj = s.seats[a.seat];
  if (!seatObj || seatObj.out) return violation("no such active seat");
  if (chain[chain.length - 1] === a.seat) return violation("you cannot counter your own joker");
  const zone = currentZone(seatObj);
  if (zone === "hole") return violation("blind hole jokers cannot counter");
  const source = seatObj[zone];
  const card = source.find((x) => x.id === a.cardId && x.rank === "JOKER");
  if (!card) return violation("no playable joker");
  seatObj[zone] = source.filter((x) => x.id !== card.id);
  s.pile.push(card);
  drawToThree(s, a.seat);
  chain.push(a.seat);
  s.interrupt.deadline = now(a) + s.config.timers.jokerMs;
  events.push({ type: "JOKER_COUNTERED", bySeat: a.seat });
  // Four jokers stacked (only possible with 4+ jokers in play): they burn like any four of a kind.
  // A real burn, announced; the stand-off ends, nobody eats, and the counterer plays again.
  // (No slap window for it: the slap house rule only opens on a burn by a play.)
  if (topFourSameRank(s.pile)) {
    burnPile(s, a.seat, events);
    s.interrupt = null;
    for (const seatIdx of chain) checkOutAndFinish(s, seatIdx, events);
    if ((s.phase as GameState["phase"]) === "finished") return null; // checkOutAndFinish may end the game
    s.phase = "turn";
    s.activeSeat = s.seats[a.seat].out ? nextActiveSeatFrom(s, a.seat) : a.seat;
  }
  return null;
}

/**
 * Pop the contiguous joker(s) off the top of the pile into the burn pile. Silently: no
 * PILE_BURNED, so clients show no "Burned!" sticker, play no wow and log no burn. The jokers just
 * leave the game; what players see and hear is the pile being eaten (or the thrower going out).
 * A real burn (`burnPile`: a 10, four of a kind) still emits the event. (Four stacked jokers would
 * four-kind-burn too, but one deck holds two jokers and they are played one at a time, so that path
 * is dormant: kept for a possible many-jokers game mode.)
 */
function burnTopJokers(s: GameState): void {
  const jokers: Card[] = [];
  while (s.pile.length > 0 && s.pile[s.pile.length - 1].rank === "JOKER") {
    jokers.push(s.pile.pop()!);
  }
  s.burned.push(...jokers);
}

/**
 * Who eats if the joker stand-off lands now: the second-to-last seat in the chain once someone
 * countered, else the next player still in after the thrower. (The client's `jokerVictimSeat`
 * mirrors this.)
 */
export function jokerReceiver(s: GameState, chain: number[]): number {
  return chain.length >= 2 ? chain[chain.length - 2] : nextActiveSeatFrom(s, chain[0]);
}

/** The receiver accepts early: exactly what the window running out does (`resolveJokerStandoff`). */
function doAcceptJoker(s: GameState, a: { seat: number }, events: GameEvent[]): RuleViolation | null {
  if (s.phase !== "jokerStandoff" || s.interrupt?.kind !== "joker") return violation("no joker standoff in progress");
  if (jokerReceiver(s, s.interrupt.chain) !== a.seat) return violation("only the player who eats can accept");
  resolveJokerStandoff(s, events);
  return null;
}

/**
 * Journey power-up: the receiver spends a Joker Blocker. The stand-off jokers burn as ever, but
 * nobody eats: the pile stays and the receiver takes the turn. A counterer who played their last
 * card still goes out, as in `resolveJokerStandoff`.
 */
function doBlockJoker(s: GameState, a: { seat: number }, events: GameEvent[]): RuleViolation | null {
  if (s.phase !== "jokerStandoff" || s.interrupt?.kind !== "joker") return violation("no joker standoff in progress");
  const chain = s.interrupt.chain;
  if (jokerReceiver(s, chain) !== a.seat) return violation("only the player who would eat can block");
  const power = s.powerUps?.[a.seat];
  if (!power || power.blockers < 1) return violation("no Joker Blocker left");
  power.blockers -= 1;
  burnTopJokers(s);
  events.push({ type: "JOKER_BLOCKED", seat: a.seat });
  s.interrupt = null;
  for (const seatIdx of chain) checkOutAndFinish(s, seatIdx, events);
  if ((s.phase as GameState["phase"]) === "finished") return null;
  s.phase = "turn";
  s.activeSeat = s.seats[a.seat].out ? nextActiveSeatFrom(s, a.seat) : a.seat;
  return null;
}

/**
 * Journey power-up: a stuck player (nothing in hand beats the pile) draws the top card of the draw
 * pile, the same end `drawToThree` takes from. The turn and its clock stay.
 */
function doExtraDraw(s: GameState, a: { seat: number }, events: GameEvent[]): RuleViolation | null {
  if (!extraDrawAllowed(s, a.seat)) return violation("no Extra Draw available");
  s.seats[a.seat].hand.push(s.drawPile.pop()!);
  s.powerUps![a.seat].draws -= 1;
  events.push({ type: "EXTRA_DRAWN", seat: a.seat });
  return null;
}

export function resolveJokerStandoff(s: GameState, events: GameEvent[]): void {
  if (s.interrupt?.kind !== "joker") return;
  const chain = s.interrupt.chain;
  const victim = jokerReceiver(s, chain);
  burnTopJokers(s);                          // Rule 1: the standoff jokers burn (silently)
  const count = s.pile.length;               // non-joker remainder
  s.seats[victim].hand.push(...s.pile);
  s.pile = [];
  events.push({ type: "JOKER_EATEN", victimSeat: victim, count });
  s.interrupt = null;
  for (const seatIdx of chain) checkOutAndFinish(s, seatIdx, events);
  if (s.phase === "finished") return;
  s.phase = "turn";
  // Eating consumes the victim's turn: play passes to whoever follows the victim,
  // never back to the victim themselves.
  s.activeSeat = nextActiveSeatFrom(s, victim);
}

function doSlap(s: GameState, a: { seat: number; at: number }, events: GameEvent[]): RuleViolation | null {
  if (s.phase !== "slapWindow" || s.interrupt?.kind !== "slap") return violation("no slap window open");
  const seatObj = s.seats[a.seat];
  if (!seatObj || seatObj.out) return violation("no such active seat");
  if (s.interrupt.taps.some((t) => t.seat === a.seat)) return violation("already slapped");
  s.interrupt.taps.push({ seat: a.seat, at: a.at });
  events.push({ type: "SLAP_TAPPED", seat: a.seat, at: a.at });
  return null;
}

/** The plain (powerless, non-joker) card of the lowest natural value; the first such on a tie. */
function lowestPlainCard(cards: Card[], config: GameState["config"]): Card | null {
  let best: Card | null = null;
  for (const card of cards) {
    if (!isPlain(card.rank, config)) continue;
    if (!best || naturalValue(card.rank) < naturalValue(best.rank)) best = card;
  }
  return best;
}

export function resolveSlapWindow(s: GameState, events: GameEvent[]): void {
  if (s.interrupt?.kind !== "slap") return;
  const { taps, resumeSeat, resumeGoAgain } = s.interrupt;
  // Determine penalty BEFORE drawing for the burner, so the draw pile isn't exhausted first
  const active = s.seats.map((x, i) => ({ x, i })).filter((p) => !p.x.out).map((p) => p.i);
  const nonTappers = active.filter((i) => !taps.some((t) => t.seat === i));
  let penalized: number | null = null;
  if (nonTappers.length === 1) penalized = nonTappers[0];
  else if (nonTappers.length > 1) {
    const r = randInt(s.rngState, nonTappers.length);
    s.rngState = r.state;
    penalized = nonTappers[r.value];
  } else if (taps.length > 0) {
    penalized = taps.reduce((worst, t) => (t.at > worst.at ? t : worst)).seat;
  }
  if (penalized !== null) {
    if (s.drawPile.length > 0) {
      s.seats[penalized].hand.push(s.drawPile.pop()!);
      events.push({ type: "SLAP_PENALTY", seat: penalized });
    } else {
      // Empty deck (owner's rule 2026-11-15): the slowest takes the lowest plain card from the
      // burned pile, so it is always a burden (never a power card or a joker). With no plain card
      // burned they are still named too slow.
      const card = lowestPlainCard(s.burned, s.config);
      if (card) {
        s.burned = s.burned.filter((x) => x.id !== card.id);
        s.seats[penalized].hand.push(card);
        events.push({ type: "SLAP_PENALTY", seat: penalized, from: "burned" });
      } else {
        events.push({ type: "SLAP_PENALTY", seat: penalized, noCard: true });
      }
    }
  }
  // Clear interrupt before out-check so a game-finishing resolution leaves no stale interrupt
  s.interrupt = null;
  // Now draw and out-check for the burner (deferred from burn to preserve penalty card)
  drawToThree(s, resumeSeat);
  checkOutAndFinish(s, resumeSeat, events);
  if (s.phase === "finished") return;
  // phase is still "slapWindow" here; only set "turn" now that we know game continues
  s.phase = "turn";
  if (resumeGoAgain && !s.seats[resumeSeat].out) s.activeSeat = resumeSeat;
  else s.activeSeat = nextActiveSeatFrom(s, resumeSeat);
}

function doResolveDeadline(s: GameState, a: { at: number }, events: GameEvent[]): RuleViolation | null {
  if (s.interrupt && s.interrupt.deadline > 0 && a.at >= s.interrupt.deadline) {
    if (s.interrupt.kind === "slap") { resolveSlapWindow(s, events); return null; }
    if (s.interrupt.kind === "joker") { resolveJokerStandoff(s, events); return null; }
    if (s.interrupt.kind === "nomination") {
      const target = nextActiveSeatFrom(s, s.interrupt.nominator);
      const nominator = s.interrupt.nominator;
      s.interrupt = null;
      s.phase = "turn";
      s.activeSeat = target;
      s.mustAnswerNomination = true;
      events.push({ type: "NOMINATED", bySeat: nominator, targetSeat: target });
      return null;
    }
  }
  if (s.steal && a.at >= s.steal.deadline) {
    // A drawn-card window closes silently: announcing it would tell the table what was drawn.
    if (s.steal.kind !== "drawn") events.push({ type: "STEAL_WINDOW_CLOSED" });
    s.steal = null;
    return null;
  }
  if (s.phase === "stupidTax" && s.turnDeadline > 0 && a.at >= s.turnDeadline) {
    // Hard forfeit: the winner didn't collect their tax in time. No swap happens —
    // the chance lapses and play proceeds to the normal swap phase.
    const winnerId = s.stupidTax ? s.seats[s.stupidTax.winnerSeat].playerId : "";
    s.stupidTax = null;
    s.turnDeadline = 0;
    s.phase = "swap";
    events.push({ type: "TAX_FORFEITED", playerId: winnerId });
    return null;
  }
  if (s.phase === "swap" && s.config.timers.swapMs > 0) {
    for (let i = 0; i < s.seats.length; i++) {
      if (!s.seats[i].lockedSwap) {
        s.seats[i].lockedSwap = true;
        events.push({ type: "SWAP_LOCKED", seat: i });
      }
    }
    beginPlay(s, events);
    return null;
  }
  if (s.phase === "turn" && s.turnDeadline > 0 && a.at >= s.turnDeadline) {
    const seatIdx = s.activeSeat;
    events.push({ type: "TURN_TIMED_OUT", seat: seatIdx });
    s.mustAnswerNomination = false;
    if (s.pile.length > 0) {
      const count = s.pile.length;
      s.seats[seatIdx].hand.push(...s.pile);
      s.pile = [];
      events.push({ type: "PICKED_UP", seat: seatIdx, count });
    }
    advanceTurn(s);
    s.turnDeadline = a.at + s.config.timers.turnMs;
    return null;
  }
  return null; // nothing expired: idempotent no-op
}

function doPlayCards(
  s: GameState, a: { seat: number; cardIds: string[]; at?: number }, events: GameEvent[],
): RuleViolation | null {
  const err = requireTurn(s, a.seat);
  if (err) return err;
  if (a.cardIds.length === 0) return violation("no cards selected");
  if (new Set(a.cardIds).size !== a.cardIds.length) return violation("duplicate cards in play");
  const seat = s.seats[a.seat];
  const zone = currentZone(seat);
  if (zone === "hole") return violation("hole cards are played with blindFlip");

  // Resolve each played card from the hand or the face-up tableau. A play may span
  // both zones (Rule A — combined play); the empties-hand check below keeps it honest.
  const fromHand: Card[] = [];
  const fromFaceUp: Card[] = [];
  for (const id of a.cardIds) {
    const h = seat.hand.find((card) => card.id === id);
    if (h) { fromHand.push(h); continue; }
    const f = seat.faceUp.find((card) => card.id === id);
    if (f) { fromFaceUp.push(f); continue; }
    return violation("card not in your playable cards");
  }
  const cards = [...fromHand, ...fromFaceUp];
  const rank = cards[0].rank;
  if (cards.some((card) => card.rank !== rank)) return violation("all cards must share one value");
  // Jokers played one at a time to keep counter-chain semantics unambiguous
  if (rank === "JOKER" && a.cardIds.length > 1) return violation("jokers are played one at a time");

  // Zone discipline: you may dip into the tableau while still holding hand cards
  // only if this play uses ALL of them (Rule A — a combined play empties the hand).
  // When the hand is already empty, `zone` is "faceUp" and fromHand is [].
  if (fromFaceUp.length > 0 && zone === "hand" && fromHand.length !== seat.hand.length) {
    return violation("a combined hand + tableau play must use all your hand cards");
  }

  const illegalNomination = s.mustAnswerNomination && !answersNomination(rank, s.config);
  const illegalRank = !canPlayRank(rank, s.pile, s.config);
  if (illegalNomination || illegalRank) {
    // Rule B — loose table-top play (the default; Table lock turns it off): a deliberate illegal
    // play from the tableau (hand already empty) eats the pile PLUS the played card(s) into the
    // hand. Wins over noSafetyNet for face-up plays; hand plays fall through to noSafetyNet below.
    if (!tableLocked(s.config) && zone === "faceUp" && s.pile.length > 0) {
      seat.faceUp = seat.faceUp.filter((card) => !a.cardIds.includes(card.id));
      s.pile.push(...cards);
      eatPile(s, a.seat, events, { kind: "misplay", rank });
      return null;
    }
    if (s.config.prison.noSafetyNet && s.pile.length > 0) {
      // No safety net: a misplay eats the pile instead of being rejected. The
      // attempted card(s) are NOT played — they stay in the seat's zone.
      eatPile(s, a.seat, events, { kind: "misplay", rank });
      return null;
    }
    if (illegalNomination) {
      return violation("you must answer the nomination with a 2, 5, Ace, or Joker — or pick up");
    }
    return violation("that card cannot beat the pile");
  }
  // clear the nomination answer constraint before resolution (Ace re-opens it if chaining)
  s.mustAnswerNomination = false;
  seat.hand = seat.hand.filter((card) => !a.cardIds.includes(card.id));
  seat.faceUp = seat.faceUp.filter((card) => !a.cardIds.includes(card.id));
  s.pile.push(...cards);
  events.push({ type: "PLAYED", seat: a.seat, cards });
  resolveAfterPlay(s, a.seat, cards, events, now(a));
  return null;
}

function doStealFourKind(
  s: GameState, a: { seat: number; cardIds: string[]; at: number }, events: GameEvent[],
): RuleViolation | null {
  if (s.steal?.kind === "drawn") return doDrawnQuickPlay(s, a, events);
  if (!s.steal || s.steal.kind !== "fourKind") return violation("no four-of-a-kind steal window open");
  const stealWindow = s.steal; // narrowed to fourKind
  if (a.at >= stealWindow.deadline) return violation("steal window closed");
  if (a.seat === s.activeSeat) return violation("the active player plays normally");
  const seat = s.seats[a.seat];
  if (!seat || seat.out) return violation("no such seat");
  if (a.cardIds.length !== stealWindow.need) return violation(`must play exactly ${stealWindow.need} card(s)`);
  if (new Set(a.cardIds).size !== a.cardIds.length) return violation("duplicate cards in play");
  const zone = currentZone(seat);
  if (zone === "hole") return violation("blind cards cannot steal");
  const source = seat[zone];
  const picked = a.cardIds.map((id) => source.find((c) => c.id === id));
  if (picked.some((c) => !c)) return violation("card not in your playable zone");
  const cards = picked as NonNullable<(typeof picked)[number]>[];
  if (cards.some((c) => c.rank !== stealWindow.rank)) return violation(`all cards must be ${stealWindow.rank}`);
  // Apply: shed the cards, become active, resolve (top run + need = 4 → burn → go again).
  seat[zone] = source.filter((c) => !a.cardIds.includes(c.id));
  s.pile.push(...cards);
  s.activeSeat = a.seat;
  events.push({ type: "PLAYED", seat: a.seat, cards });
  events.push({ type: "TURN_STOLEN", seat: a.seat, rank: stealWindow.rank });
  s.steal = null;
  resolveAfterPlay(s, a.seat, cards, events, now(a));
  return null;
}

/** DEV-1172: the drawer adds the drawn card(s) of the top rank, sent as the stealFourKind move. */
function doDrawnQuickPlay(
  s: GameState, a: { seat: number; cardIds: string[]; at: number }, events: GameEvent[],
): RuleViolation | null {
  const w = s.steal;
  if (!w || w.kind !== "drawn") return violation("no quick-play window open");
  if (a.at >= w.deadline) return violation("quick-play window closed");
  if (a.seat !== w.seat) return violation("only the player who drew it can quick-play");
  const seat = s.seats[a.seat];
  if (!seat || seat.out) return violation("no such seat");
  if (a.cardIds.length === 0) return violation("no cards selected");
  if (new Set(a.cardIds).size !== a.cardIds.length) return violation("duplicate cards in play");
  if (a.cardIds.some((id) => !w.cardIds.includes(id))) return violation("only the drawn card can be quick-played");
  const picked = a.cardIds.map((id) => seat.hand.find((c) => c.id === id));
  if (picked.some((c) => !c)) return violation("card not in your hand");
  const cards = picked as Card[];
  seat.hand = seat.hand.filter((c) => !a.cardIds.includes(c.id));
  s.pile.push(...cards);
  s.activeSeat = a.seat;
  events.push({ type: "PLAYED", seat: a.seat, cards });
  events.push({ type: "QUICK_PLAYED", seat: a.seat, rank: w.rank });
  s.steal = null;
  resolveAfterPlay(s, a.seat, cards, events, now(a));
  return null;
}

function doCounterEight(
  s: GameState, a: { seat: number; cardIds: string[]; at: number }, events: GameEvent[],
): RuleViolation | null {
  if (!s.steal || s.steal.kind !== "counterEight") return violation("no counter-8 window open");
  if (a.at >= s.steal.deadline) return violation("counter-8 window closed");
  if (a.seat === s.steal.actor) return violation("the active player plays normally");
  const seat = s.seats[a.seat];
  if (!seat || seat.out) return violation("no such seat");
  if (a.cardIds.length === 0) return violation("no cards selected");
  if (new Set(a.cardIds).size !== a.cardIds.length) return violation("duplicate cards in play");
  const zone = currentZone(seat);
  if (zone === "hole") return violation("blind cards cannot counter");
  const source = seat[zone];
  const picked = a.cardIds.map((id) => source.find((c) => c.id === id));
  if (picked.some((c) => !c)) return violation("card not in your playable zone");
  const cards = picked as NonNullable<(typeof picked)[number]>[];
  if (cards.some((c) => c.rank !== "8")) return violation("counter-8 must play eights");
  // Apply: shed the eights, become the skip origin, resolve (burn if four, else 8-skip from here).
  seat[zone] = source.filter((c) => !a.cardIds.includes(c.id));
  s.pile.push(...cards);
  s.activeSeat = a.seat;
  events.push({ type: "PLAYED", seat: a.seat, cards });
  events.push({ type: "COUNTER_EIGHT", seat: a.seat, count: cards.length });
  s.steal = null;
  resolveAfterPlay(s, a.seat, cards, events, now(a));
  return null;
}

function doStupidTaxSwap(
  s: GameState,
  a: { seat: number; takeZone: "faceUp" | "hole"; takeIndex: number; giveZone: "hand" | "faceUp" | "hole"; giveIndex: number },
  events: GameEvent[],
): RuleViolation | null {
  if (s.phase !== "stupidTax" || !s.stupidTax) return violation("not in stupid tax phase");
  if (a.seat !== s.stupidTax.winnerSeat) return violation("only the winner collects the tax");
  const winner = s.seats[s.stupidTax.winnerSeat];
  const shithead = s.seats[s.stupidTax.shitheadSeat];
  const takeArr = shithead[a.takeZone];
  const giveArr = winner[a.giveZone];
  if (a.takeIndex < 0 || a.takeIndex >= takeArr.length) return violation("no such card to take");
  if (a.giveIndex < 0 || a.giveIndex >= giveArr.length) return violation("no such card to give");
  const taken = takeArr[a.takeIndex];
  takeArr[a.takeIndex] = giveArr[a.giveIndex];
  giveArr[a.giveIndex] = taken;
  events.push({ type: "TAX_APPLIED", fromPlayerId: shithead.playerId, toPlayerId: winner.playerId });
  s.stupidTax = null;
  s.turnDeadline = 0;
  s.phase = "swap";
  return null;
}

/** Eat the pile into a seat's hand and pass the turn. Backs both pick-up and the misplay-eat. */
function eatPile(
  s: GameState,
  seatIdx: number,
  events: GameEvent[],
  cause: { kind: "pickup" } | { kind: "misplay"; rank: Rank },
): void {
  const seat = s.seats[seatIdx];
  const count = s.pile.length;
  seat.hand.push(...s.pile);
  s.pile = [];
  s.mustAnswerNomination = false;
  if (cause.kind === "misplay") {
    events.push({ type: "MISPLAY_EATEN", seat: seatIdx, rank: cause.rank, count });
  } else {
    events.push({ type: "PICKED_UP", seat: seatIdx, count });
  }
  advanceTurn(s);
}

function doPickUpPile(s: GameState, a: { seat: number }, events: GameEvent[]): RuleViolation | null {
  const err = requireTurn(s, a.seat);
  if (err) return err;
  if (s.pile.length === 0) return violation("nothing to pick up");
  eatPile(s, a.seat, events, { kind: "pickup" });
  return null;
}

function doBlindFlip(
  s: GameState, a: { seat: number; holeIndex: number; at?: number }, events: GameEvent[],
): RuleViolation | null {
  const err = requireTurn(s, a.seat);
  if (err) return err;
  const seat = s.seats[a.seat];
  if (currentZone(seat) !== "hole") return violation("you still have hand or face-up cards");
  if (!Number.isInteger(a.holeIndex) || a.holeIndex < 0 || a.holeIndex >= seat.hole.length) {
    return violation("no hole card at that position");
  }
  const card = seat.hole[a.holeIndex];
  seat.hole = seat.hole.filter((_, i) => i !== a.holeIndex);
  // During nomination, blind flip "plays" only if rank is an answer rank; otherwise eat
  const answerRequired = s.mustAnswerNomination;
  s.mustAnswerNomination = false;
  if (answerRequired) {
    if (answersNomination(card.rank, s.config) && canPlayRank(card.rank, s.pile, s.config)) {
      s.pile.push(card);
      events.push({ type: "PLAYED", seat: a.seat, cards: [card], blind: true });
      resolveAfterPlay(s, a.seat, [card], events, now(a));
    } else {
      events.push({ type: "BLIND_FLIP_FAILED", seat: a.seat, card });
      seat.hand.push(...s.pile, card);
      s.pile = [];
      advanceTurn(s);
    }
  } else if (canPlayRank(card.rank, s.pile, s.config)) {
    s.pile.push(card);
    events.push({ type: "PLAYED", seat: a.seat, cards: [card], blind: true });
    resolveAfterPlay(s, a.seat, [card], events, now(a));
  } else {
    events.push({ type: "BLIND_FLIP_FAILED", seat: a.seat, card });
    seat.hand.push(...s.pile, card);
    s.pile = [];
    advanceTurn(s);
  }
  return null;
}
