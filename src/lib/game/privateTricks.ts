import {
  applyAction, createGame, isViolation, jokerCount, shuffle,
  type Action, type ApplyResult, type CreateGameOptions, type GameState, type GameView,
} from "@/engine";
import { showSeatTricks } from "./visibleTricks";
import { playTrick, trickOptions, type StoryState, type TrickMove, type TrickState } from "../journey/trickPlay";
import { KINDS, trickGrant, type Trick } from "../journey/tricks";

export type Pick = [Trick, Trick];
export type TableAction = Action
  | { type: "equip"; seat: number; pair: Pick; at: number }
  | { type: "trick"; seat: number; move: TrickMove; at: number };

type Table = GameState & {
  pendingDeal?: { seed: string; tax?: CreateGameOptions["tax"] };
  pairs?: (Pick | null)[];
  personal?: Record<number, TrickState>;
};

export type PersonalView = GameView & {
  selection?: { ready: number; reserved: number; pair: Pick | null };
  myTricks?: { equipped: Pick; options: ReturnType<typeof trickOptions> };
};

export function isPair(value: unknown): value is Pick {
  return Array.isArray(value) && value.length === 2 && value[0] !== value[1] && value.every(k => KINDS.includes(k));
}

const reserved = (s: Table) => s.pairs?.filter(p => p?.includes("startJokers")).length ?? 0;

/** No cards in any view, including reconnects, until all choices are committed. */
export function prepareTable(opts: CreateGameOptions, now: number): GameState {
  const s: Table = createGame(opts);
  if (!opts.config.tableTricks) return s;
  s.pendingDeal = { seed: opts.seed, tax: opts.tax };
  s.pairs = s.seats.map(() => null);
  s.phase = "swap";
  s.stupidTax = null;
  s.turnDeadline = now + 90_000;
  s.drawPile = [];
  for (const seat of s.seats) {
    seat.hand = [];
    seat.faceUp = [];
    seat.hole = [];
  }
  return s;
}

/** Reserve actual Jokers before anyone sees cards. Protect each other reservation. */
export function reserveJokers(s: GameState, seats: number[]) {
  const protectedIds = new Set(seats.map(i => s.seats[i].hand.find(c => c.rank === "JOKER")?.id));
  for (const i of seats) {
    const hand = s.seats[i].hand;
    if (hand.some(c => c.rank === "JOKER")) continue;
    const zones = [s.drawPile, ...s.seats.flatMap(p => [p.hole, p.faceUp, p.hand])];
    const available = (c: typeof hand[number]) => c.rank === "JOKER" && !protectedIds.has(c.id);
    const zone = zones.find(cards => cards.some(available));
    if (!zone) throw Error("No Joker available for reserved seat");
    const j = zone.findIndex(available);
    [zone[j], hand[0]] = [hand[0], zone[j]];
    protectedIds.add(hand[0].id);
    s.powerUps![i].startJokerDealt = true;
  }
  if (seats.length) {
    const mixed = shuffle(s.drawPile, s.rngState);
    s.drawPile = mixed.items;
    s.rngState = mixed.state;
  }
  return s;
}

function select(s: Table, a: TableAction): ApplyResult {
  const pairs = s.pairs!.slice();
  const count = jokerCount(s.config);
  if (a.type === "resolveDeadline") {
    if (a.at < s.turnDeadline) return { state: s, events: [] };
    pairs.forEach((p, i) => { if (!p) pairs[i] = ["draws", count ? "blockers" : "peek"]; });
  } else if (a.type === "equip" && s.seats[a.seat] && !pairs[a.seat] && isPair(a.pair)) {
    if (!count && a.pair.includes("blockers")) return { error: "No Jokers at this table" };
    if (a.pair.includes("startJokers") && reserved(s) >= count) return { error: "All starting Jokers are reserved" };
    pairs[a.seat] = a.pair;
  } else return { error: "Waiting for Trick choices" };
  const version = s.version + 1;
  if (pairs.includes(null)) {
    const waiting: Table = { ...s, pairs, version };
    return { state: waiting, events: [] };
  }
  const powerUps = Object.fromEntries(pairs.map((p, i) => [i, trickGrant(p!)]));
  const dealt: Table = createGame({
    ...s.pendingDeal!, config: s.config, now: a.at, playerIds: s.seats.map(p => p.playerId), powerUps,
  });
  dealt.version = version;
  dealt.pairs = pairs;
  reserveJokers(dealt, pairs.flatMap((p, i) => p?.includes("startJokers") ? [i] : []));
  return { state: dealt, events: [] };
}

export function personalView(s: Table, seat: number, view: PersonalView): PersonalView {
  if (seat < 0 || !s.pairs) return view;
  const pair = s.pairs[seat];
  if (s.pendingDeal) {
    view.selection = { ready: s.pairs.filter(Boolean).length, reserved: reserved(s), pair };
    return view;
  }
  s.pairs.forEach((p, i) => {
    if (p) showSeatTricks(view, s, i, p, s.personal?.[i]?.used);
  });
  if (pair && s.phase !== "finished" && !s.seats[seat].out) {
    const options = trickOptions({ ...s, tricks: s.personal?.[seat] }, pair, seat);
    if (s.steal && s.steal.kind !== "drawn") {
      options.peek = options.swap = options.retry = options.lucky = false;
    }
    view.myTricks = { equipped: pair, options };
  }
  return view;
}

/** A temporary Story adapter keeps hidden cards and spent flags scoped to one seat. */
function applySeatTrick(s: Table, seat: number, move: TrickMove, at: number): ApplyResult {
  const pair = s.pairs?.[seat];
  if (!pair || !s.config.tableTricks || s.steal && s.steal.kind !== "drawn") {
    return { error: "Trick unavailable" };
  }
  const result = playTrick({ ...s, tricks: s.personal?.[seat] }, pair, move, at, seat);
  if (isViolation(result)) return result;
  const next: StoryState & Table = result.state;
  if (next.tricks) next.personal = { ...next.personal, [seat]: next.tricks };
  delete next.tricks;
  return result;
}

export function applyTableAction(s: Table, a: TableAction): ApplyResult {
  if (s.pendingDeal) return select(s, a);
  if (a.type === "equip") return { error: "Already dealt" };
  const seat = s.activeSeat;
  if (s.personal?.[seat]?.choosing) {
    if (a.type === "resolveDeadline") {
      if (!s.turnDeadline || a.at < s.turnDeadline) return { state: s, events: [] };
      // Closing Lucky Draw or timing out takes the first card.
      const chosen = applySeatTrick(s, seat, { kind: "choose", index: 0 }, a.at);
      if (isViolation(chosen)) return chosen;
      return applyAction({ ...chosen.state, version: s.version }, a);
    }
    if (a.type !== "trick" || a.seat !== seat || a.move.kind !== "choose") return { error: "Choose a card first" };
  }
  if (a.type === "trick") return applySeatTrick(s, a.seat, a.move, a.at);
  // Early resolves must not extend a timed turn or expire a pending choice.
  if (s.pairs && a.type === "resolveDeadline" && s.phase === "turn" &&
      (!s.turnDeadline || a.at < s.turnDeadline) && (!s.steal || a.at < s.steal.deadline)) {
    return { state: s, events: [] };
  }
  return applyAction(s, a);
}
