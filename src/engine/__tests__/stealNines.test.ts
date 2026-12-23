import { describe, expect, it } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { standardConfig, isViolation } from "../types";
import type { Action, Card, GameState } from "../types";

// Player report (2026-11-29): "couldn't quick play two nines when there were two nines on the pile".
// Rule: with N of a rank on top of the pile (N = 1..3), another player holding the other 4 - N may
// play them out of turn, which completes four of a kind, burns the pile and takes the turn.

function turnGame(): GameState {
  let g = createGame({ seed: "nines", playerIds: ["a", "b", "c", "d"], config: standardConfig(1) });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }
  g.pile = [];
  g.seats.forEach((seat, i) => (seat.hand = [{ id: `filler${i}`, rank: "4", suit: "S" }]));
  return g;
}
function apply(g: GameState, a: Action): GameState {
  const r = applyAction(g, a);
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const SUITS = ["C", "D", "H", "S"] as const;
const nines = (from: number, n: number): Card[] =>
  Array.from({ length: n }, (_, k) => ({ id: `9${SUITS[from + k]}`, rank: "9" as const, suit: SUITS[from + k] }));

describe.each([1, 2, 3])("%i nine(s) on the pile", (onPile) => {
  const need = 4 - onPile;

  it.each([2, 3])(`the seat at active+%i steals with the other ${need}`, (offset) => {
    const g = turnGame();
    const active = g.activeSeat;
    const thief = (active + offset) % 4;
    g.seats[active].hand.push(...nines(0, onPile));
    g.seats[thief].hand.push(...nines(onPile, need));
    const opened = apply(g, { type: "playCards", seat: active, cardIds: nines(0, onPile).map((c) => c.id) });
    expect(opened.steal).toMatchObject({ kind: "fourKind", rank: "9", need });
    const legal = legalActions(opened, opened.seats[thief].playerId);
    expect(legal.stealCardIds).toHaveLength(need);
    const after = apply(opened, { type: "stealFourKind", seat: thief, cardIds: legal.stealCardIds, at: opened.steal!.deadline - 1 });
    expect(after.pile).toEqual([]);
    expect(after.activeSeat).toBe(thief);
  });

  it(`the next player (on turn, no pill) burns by playing the other ${need} normally`, () => {
    const g = turnGame();
    const active = g.activeSeat;
    const next = (active + 1) % 4;
    g.seats[active].hand.push(...nines(0, onPile));
    g.seats[next].hand.push(...nines(onPile, need));
    const opened = apply(g, { type: "playCards", seat: active, cardIds: nines(0, onPile).map((c) => c.id) });
    expect(opened.activeSeat).toBe(next);
    expect(legalActions(opened, opened.seats[next].playerId).stealCardIds).toEqual([]);
    const after = apply(opened, { type: "playCards", seat: next, cardIds: nines(onPile, need).map((c) => c.id) });
    expect(after.pile).toEqual([]);
    expect(after.activeSeat).toBe(next);
  });
});

it("two nines from two different players still open a window for the last two", () => {
  const g = turnGame();
  g.drawPile = g.drawPile.filter((c) => c.rank !== "9"); // no drawn match (DEV-1172 window)
  const a = g.activeSeat;
  const b = (a + 1) % 4;
  const thief = (a + 3) % 4;
  g.seats[a].hand.push(...nines(0, 1));
  g.seats[b].hand.push(...nines(1, 1));
  g.seats[thief].hand.push(...nines(2, 2));
  const one = apply(g, { type: "playCards", seat: a, cardIds: ["9C"] });
  // Window after the first nine asks for 3: the thief has only 2, so no window yet.
  expect(one.steal).toBeNull();
  const two = apply(one, { type: "playCards", seat: b, cardIds: ["9D"] });
  expect(two.steal).toMatchObject({ kind: "fourKind", rank: "9", need: 2 });
  const after = apply(two, { type: "stealFourKind", seat: thief, cardIds: legalActions(two, two.seats[thief].playerId).stealCardIds, at: two.steal!.deadline - 1 });
  expect(after.pile).toEqual([]);
});

it("nines in the face-up cards do not steal while the hand still has cards", () => {
  const g = turnGame();
  g.drawPile = g.drawPile.filter((c) => c.rank !== "9"); // no drawn match (DEV-1172 window)
  const active = g.activeSeat;
  const thief = (active + 2) % 4;
  g.seats[active].hand.push(...nines(0, 2));
  g.seats[thief].faceUp = nines(2, 2);
  const opened = apply(g, { type: "playCards", seat: active, cardIds: ["9C", "9D"] });
  expect(opened.steal).toBeNull();
});
