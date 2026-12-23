import { expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { southAfricanConfig, isViolation } from "../types";
import type { Action, Card, GameState } from "../types";

// SA has skip8 + counterEight on. After active plays, turn advances to (active+1)%4.
function turnGame(): GameState {
  let g = createGame({ seed: "c8", playerIds: ["a", "b", "c", "d"], config: southAfricanConfig(1) });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }
  return g;
}
function apply(g: GameState, a: Action): GameState {
  const r = applyAction(g, a);
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

// active plays one 8 (skip 1); a non-active holder of eights exists at (active+2)%4.
// Other seats are given K-only hands to prevent spurious counter-8 windows after resolution.
function openCounter(holderEights: Card[]) {
  const g0 = turnGame();
  const active = g0.activeSeat;
  const holder = (active + 2) % 4;
  // Clear all hands so only active and holder have controlled cards (no stray 8s).
  g0.seats.forEach((s, i) => {
    if (i !== active && i !== holder) s.hand = [{ id: `k${i}`, rank: "K", suit: "S" }];
  });
  g0.seats[active].hand = [{ id: "8a", rank: "8", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g0.seats[holder].hand = [...holderEights, { id: "kx", rank: "K", suit: "C" }];
  g0.pile = [];
  const g = apply(g0, { type: "playCards", seat: active, cardIds: ["8a"], at: 1000 });
  return { g, active, holder };
}

test("an 8 played with a non-active 8-holder opens a counterEight window (not fourKind)", () => {
  const { g } = openCounter([{ id: "8b", rank: "8", suit: "H" }]);
  expect(g.steal?.kind).toBe("counterEight");
});

test("no window when nobody else holds an 8", () => {
  const g0 = turnGame();
  const active = g0.activeSeat;
  g0.seats.forEach((s) => (s.hand = [{ id: `x${s.playerId}`, rank: "K", suit: "S" }]));
  g0.seats[active].hand = [{ id: "8a", rank: "8", suit: "S" }, { id: "9q", rank: "9", suit: "H" }];
  g0.pile = [];
  const g = apply(g0, { type: "playCards", seat: active, cardIds: ["8a"], at: 1000 });
  expect(g.steal).toBeNull();
});

test("counterEight re-skips from the counter-er by the number of eights played", () => {
  const { g, holder } = openCounter([{ id: "8b", rank: "8", suit: "H" }]);
  const next = apply(g, { type: "counterEight", seat: holder, cardIds: ["8b"], at: 1100 });
  expect(next.steal).toBeNull();
  // counter-er shed the 8; play advanced from the counter-er (1 skip): holder+1+1
  expect(next.seats[holder].hand.some((c) => c.rank === "8" && c.id === "8b")).toBe(false);
  expect(next.activeSeat).toBe((holder + 2) % 4);
});

test("four eights through a counter burns and the counter-er goes again", () => {
  // active already put one 8 down; holder plays three 8s -> four on top -> burn
  const { g, holder } = openCounter([
    { id: "8b", rank: "8", suit: "H" }, { id: "8c", rank: "8", suit: "D" }, { id: "8d", rank: "8", suit: "C" },
  ]);
  const next = apply(g, { type: "counterEight", seat: holder, cardIds: ["8b", "8c", "8d"], at: 1100 });
  expect(next.pile).toEqual([]);          // burned
  expect(next.activeSeat).toBe(holder);   // goAgain — counter-er plays again
});

test("rejections: closed/expired/active-seat/non-8 cards", () => {
  const { g, active, holder } = openCounter([{ id: "8b", rank: "8", suit: "H" }]);
  expect(isViolation(applyAction(g, { type: "counterEight", seat: holder, cardIds: ["8b"], at: g.steal!.deadline + 1 }))).toBe(true);
  expect(isViolation(applyAction(g, { type: "counterEight", seat: active, cardIds: [], at: 1100 }))).toBe(true);
  // a seat playing a non-8 id it doesn't hold as an 8
  expect(isViolation(applyAction(g, { type: "counterEight", seat: holder, cardIds: ["kx"], at: 1100 }))).toBe(true);
});

test("legalActions exposes counterEightCardIds to the eligible holder only", () => {
  const { g, holder, active } = openCounter([{ id: "8b", rank: "8", suit: "H" }, { id: "8c", rank: "8", suit: "D" }]);
  expect(legalActions(g, g.seats[holder].playerId).counterEightCardIds.length).toBe(2);
  expect(legalActions(g, g.seats[active].playerId).counterEightCardIds.length).toBe(0);
});
