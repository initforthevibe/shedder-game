import { describe, expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { isViolation, southAfricanConfig } from "@/engine/types";
import type { GameEvent, GameState } from "@/engine/types";
import { viewFor, type GameView } from "@/engine/view";
import { c, makeState, seat } from "@/engine/__tests__/helpers";
import { SKIPPED_BANNER_MS, skippedSeats } from "../skipped";

type Played = { state: GameState; view: GameView; events: GameEvent[] };

function play(s: GameState, seatIdx: number, ranks: string[]): Played {
  const ids = ranks.map((r) => s.seats[seatIdx].hand.find((x) => `${x.rank}${x.suit}` === r)!.id);
  const r = applyAction(s, { type: "playCards", seat: seatIdx, cardIds: ids });
  if (isViolation(r)) throw new Error(r.error);
  return { state: r.state, view: viewFor(r.state, s.seats[0].playerId), events: r.events };
}
/** Close a counter-eight (steal) window the move opened, as its deadline would. */
function settle(s: GameState): GameState {
  if (!s.steal) return s;
  const r = applyAction(s, { type: "resolveDeadline", at: s.steal.deadline + 1 });
  return isViolation(r) ? s : r.state;
}

const draw = () => [c("3C"), c("3D"), c("3H"), c("3S"), c("4C"), c("4D")];

/** n players; seat 0 holds `hand0`, the others `hands[i]` (default two kings). */
function table(n: number, hand0: string[], hands: string[][] = [], over: Partial<GameState> = {}): GameState {
  const ids = ["a", "b", "c", "d"].slice(0, n);
  return makeState({
    config: southAfricanConfig(1),
    seats: ids.map((id, i) => seat(id, { hand: (i === 0 ? hand0 : (hands[i] ?? ["KD", "KH"])).map(c) })),
    pile: [c("4S")],
    drawPile: draw(),
    ...over,
  });
}

/** What the engine says: the seats the turn passed over (from the player, one step per skip), never the player or whoever has the turn now. */
function engineSkipped(before: GameState, actor: number, after: GameState, count: number): number[] {
  const n = after.seats.length;
  const next = (i: number) => {
    for (let k = 1; k <= n; k++) {
      const j = (i + after.direction * k + n * k) % n;
      if (!after.seats[j].out) return j;
    }
    return i;
  };
  const out: number[] = [];
  let cur = next(actor);
  for (let k = 0; k < count; k++) {
    out.push(cur);
    cur = next(cur);
  }
  expect(cur).toBe(after.activeSeat); // the walk agrees with the engine's own turn
  return [...new Set(out.filter((s) => s !== actor && s !== after.activeSeat))];
}
const skipCount = (events: GameEvent[]) =>
  events.reduce((n, e) => (e.type === "PLAYERS_SKIPPED" ? n + e.count : n), 0);

describe("skippedSeats", () => {
  test("a batch with no skip names nobody", () => {
    const { view, events } = play(table(4, ["9S", "6S"]), 0, ["9S"]);
    expect(skippedSeats(events, view)).toEqual([]);
    expect(skippedSeats([], view)).toEqual([]);
  });

  test("one 8 skips the next seat", () => {
    const s = table(4, ["8S", "6S"]);
    const r = play(s, 0, ["8S"]);
    expect(skippedSeats(r.events, r.view)).toEqual([1]);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("two 8s skip the next two seats, all at once", () => {
    const s = table(4, ["8S", "8H", "6S"]);
    const r = play(s, 0, ["8S", "8H"]);
    expect(r.state.activeSeat).toBe(3);
    expect(skippedSeats(r.events, r.view)).toEqual([1, 2]);
  });

  test("skips follow the direction and pass over seats that are out", () => {
    const s = table(4, ["8S", "8H", "6S"], [], { direction: -1 });
    s.seats[3].out = true;
    s.seats[3].hand = [];
    const r = play(s, 0, ["8S", "8H"]);
    expect(skippedSeats(r.events, r.view)).toEqual([2, 1]);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("two players, one 8: the only opponent is skipped", () => {
    const s = table(2, ["8S", "6S"]);
    const r = play(s, 0, ["8S"]);
    expect(r.state.activeSeat).toBe(0);
    expect(skippedSeats(r.events, r.view)).toEqual([1]);
  });

  test("two players, two 8s: the turn comes back round to the opponent, so nobody is skipped", () => {
    const s = table(2, ["8S", "8H", "6S"]);
    const r = play(s, 0, ["8S", "8H"]);
    expect(r.state.activeSeat).toBe(1);
    expect(skippedSeats(r.events, r.view)).toEqual([]);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("three players, three 8s: only the seat that really loses its turn, never the one now on the clock", () => {
    const s = table(3, ["8S", "8H", "8D", "6S"]);
    const r = play(s, 0, ["8S", "8H", "8D"]);
    expect(r.state.activeSeat).toBe(1);
    expect(skippedSeats(r.events, r.view)).toEqual([2]);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("three players, the player goes out with two 8s", () => {
    const s = table(3, ["8S", "8H"], [], { drawPile: [] });
    const r = play(s, 0, ["8S", "8H"]);
    expect(r.state.seats[0].out).toBe(true);
    expect(skippedSeats(r.events, r.view)).not.toContain(r.state.activeSeat);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("several moves joined into one batch: each skip walks from the player before it", () => {
    // seat 0 plays a 6, seat 1 plays an 8: the 8 skips seat 2 (not seat 1).
    const s = table(4, ["6S", "9S"], [[], ["8D", "KC"], ["KD", "KH"], ["KD", "KH"]]);
    const r1 = play(s, 0, ["6S"]);
    const r2 = play(settle(r1.state), 1, ["8D"]);
    const merged = [...r1.events, ...r2.events];
    expect(skippedSeats(merged, r2.view)).toEqual([2]);
  });

  test("two skips in one joined batch name both skipped seats", () => {
    // seat 0 plays an 8 (skips 1, turn to 2); seat 2 plays an 8 (skips 3, turn to 0).
    const s = table(4, ["8S", "6S"], [[], ["KD", "KH"], ["8D", "KC"], ["KD", "KH"]]);
    const r1 = play(s, 0, ["8S"]);
    const r2 = play(settle(r1.state), 2, ["8D"]);
    expect(r2.state.activeSeat).toBe(0);
    expect(skippedSeats([...r1.events, ...r2.events], r2.view)).toEqual([1, 3]);
  });

  test("a reversal in the same move counts first, read from the move's own view (reverse on doubles)", () => {
    const s = table(4, ["8S", "8H", "6S"]);
    s.config = { ...s.config, prison: { ...s.config.prison, reverseOnDoubles: true } };
    const r = play(s, 0, ["8S", "8H"]);
    expect(r.events.some((e) => e.type === "DIRECTION_REVERSED")).toBe(true);
    expect(skippedSeats(r.events, r.view)).toEqual([3, 2]);
    expect(skippedSeats(r.events, r.view)).toEqual(engineSkipped(s, 0, r.state, skipCount(r.events)));
  });

  test("the view from before the move gives the same seats when that move did not reverse (reverse on doubles with two 8s is the known exception)", () => {
    // Live batches now arrive with their own view (heldEvents.ts); a hold that times out can
    // still pair a batch with the view before it.
    const s = table(4, ["8S", "8H", "6S"]);
    const r = play(s, 0, ["8S", "8H"]);
    expect(skippedSeats(r.events, viewFor(s, "a"))).toEqual(skippedSeats(r.events, r.view));
  });

  test("the actor is never named, and without a PLAYED event the active seat walks", () => {
    const { view } = play(table(4, ["9S", "6S"]), 0, ["9S"]);
    expect(skippedSeats([{ type: "PLAYERS_SKIPPED", count: 1 }], view)).toEqual([(view.activeSeat + 1) % 4]);
  });

  test("the banner shows for 2 seconds", () => {
    expect(SKIPPED_BANNER_MS).toBe(2000);
  });
});

describe("only 8s give Skipped pills", () => {
  test("a last joker thrown out on an empty table skips the would-be eater, but shows no pill", () => {
    const s = table(3, ["JOKER"], [], { pile: [], drawPile: [] }); // no draw pile: the thrower goes out
    const joker = s.seats[0].hand.find((x) => x.rank === "JOKER")!;
    const r = applyAction(s, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.events.some((e) => e.type === "PLAYERS_SKIPPED")).toBe(true); // the engine does skip
    expect(skippedSeats(r.events, viewFor(r.state, "a"))).toEqual([]);
  });
  test("an 8 still names the skipped seat", () => {
    const p = play(table(3, ["8C", "KC"]), 0, ["8C"]);
    expect(skippedSeats(p.events, p.view)).toEqual([1]);
  });
});
