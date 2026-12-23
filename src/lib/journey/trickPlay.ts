import {
  applyAction,
  isViolation,
  legalActions,
  type Action,
  type ApplyResult,
  type Card,
  type GameState,
} from "@/engine";
import type { Challenge, Trick } from "./tricks";

export type TrickMove =
  | { kind: "peek"; index: number }
  | { kind: "swap"; hand: string; up: string }
  | { kind: "mulligan"; ids: string[] }
  | { kind: "retry"; first: number; second: number }
  | { kind: "lucky" }
  | { kind: "choose"; index: number };

export interface TrickState {
  used: Trick[];
  peekId?: string;
  choosing?: boolean;
  lastActor?: number;
  earned: Challenge[];
}
export type StoryState = GameState & { tricks?: TrickState };
const empty = (): TrickState => ({ used: [], earned: [] });
export function trickOptions(s: StoryState, equipped: readonly Trick[], seat = 0) {
  const me = s.seats[seat];
  const info = s.tricks ?? empty();
  const turn = s.phase === "turn" && s.activeSeat === seat && !me.out;
  const left = (k: Trick) => equipped.includes(k) && !info.used.includes(k) && !info.choosing;
  const known = me.hole.findIndex((c) => c.id === info.peekId);
  return {
    used: info.used,
    peek: turn && left("peek") && me.hole.length > 0,
    known: known < 0 ? null : { index: known, card: me.hole[known] },
    swap: turn && left("swap") && !!me.hand.length && !!me.faceUp.length,
    mulligan: s.phase === "swap" && !me.lockedSwap && left("mulligan") && !!s.drawPile.length,
    retry: turn && left("retry") && me.hole.length >= 2 && !me.hand.length && !me.faceUp.length,
    lucky: turn && left("lucky") && s.drawPile.length > 0,
    choices: info.choosing ? s.drawPile.slice(-3).reverse() : [],
    hand: me.hand,
    up: me.faceUp,
    holes: me.hole.length,
    deck: s.drawPile.length,
  };
}
const invalid = { error: "Trick unavailable" };
const indexOf = (cards: Card[], id: string) => cards.findIndex((c) => c.id === id);

/** The caller supplies only the acting seat’s Trick state. Story uses seat zero. */
export function playTrick(state: StoryState, equipped: readonly Trick[], move: TrickMove, at: number, seat = 0): ApplyResult {
  const options = trickOptions(state, equipped, seat);
  const s: StoryState = structuredClone(state);
  const info = (s.tricks ??= empty());
  const me = s.seats[seat];
  if (move.kind === "choose") {
    if (!Number.isInteger(move.index) || !options.choices[move.index]) return invalid;
    me.hand.push(...s.drawPile.splice(s.drawPile.length - 1 - move.index, 1));
    info.choosing = false;
  } else {
    if (!options[move.kind]) return invalid;
    info.used.push(move.kind);
    switch (move.kind) {
      case "peek":
        if (!Number.isInteger(move.index) || !me.hole[move.index]) return invalid;
        info.peekId = me.hole[move.index].id;
        break;
      case "swap": {
        const h = indexOf(me.hand, move.hand),
          u = indexOf(me.faceUp, move.up);
        if (h < 0 || u < 0) return invalid;
        [me.hand[h], me.faceUp[u]] = [me.faceUp[u], me.hand[h]];
        break;
      }
      case "mulligan": {
        if (
          !move.ids.length ||
          move.ids.length > Math.min(3, s.drawPile.length) ||
          new Set(move.ids).size !== move.ids.length
        )
          return invalid;
        const indices = move.ids.map((id) => indexOf(me.hand, id));
        if (indices.some((i) => i < 0)) return invalid;
        for (const i of indices) {
          s.drawPile.unshift(me.hand[i]);
          me.hand[i] = s.drawPile.pop()!;
        }
        break;
      }
      case "lucky":
        info.choosing = true;
        break;
      case "retry": {
        if (!Number.isInteger(move.first) || !me.hole[move.first] || move.first === move.second || !Number.isInteger(move.second) || !me.hole[move.second]) return invalid;
        const flip = (from: StoryState, holeIndex: number) =>
          (state.config.tableTricks ? applyAction : storyAction)(from, { type: "blindFlip", seat, holeIndex, at });
        const first = flip(state, move.first);
        // A successful first flip is an ordinary play. Only the rescue spends a Trick.
        if (isViolation(first) || !first.events.some((e) => e.type === "BLIND_FLIP_FAILED")) return first;
        info.peekId = me.hole[move.first].id;
        return flip(s, move.second);
      }
    }
  }
  s.version++;
  if (move.kind !== "peek") s.steal = null;
  return { state: s, events: [] };
}

export function storyAction(state: StoryState, action: Action): ApplyResult {
  if (state.tricks?.choosing) return invalid;
  const result = applyAction(state, action);
  if (isViolation(result)) return result;
  const s: StoryState = result.state;
  const info = (s.tricks ??= empty());
  const earn = (id: Challenge) => {
    if (!info.earned.includes(id)) info.earned.push(id);
  };
  for (const e of result.events) {
    if (e.type === "PLAYED") info.lastActor = e.seat;
    if (e.type === "PILE_BURNED" && e.bySeat === 0 && s.burned.length - state.burned.length > 10) earn("lucky");
    if (
      e.type === "JOKER_EATEN" &&
      e.count > 0 &&
      e.victimSeat !== 0 &&
      state.interrupt?.kind === "joker" &&
      state.interrupt.chain.at(-1) === 0
    )
      earn("swap");
    if (
      e.type === "PICKED_UP" &&
      action.type === "pickUpPile" &&
      e.count &&
      e.seat !== 0 &&
      info.lastActor === 0 &&
      !legalActions(state, state.seats[e.seat].playerId).playableCardIds.length &&
      state.seats[e.seat].hand.length + state.seats[e.seat].faceUp.length > 0
    )
      earn("swap");
  }
  if (!s.pile.length) delete info.lastActor;
  return result;
}
