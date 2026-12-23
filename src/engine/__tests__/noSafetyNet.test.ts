import { expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { legalActions } from "../legal";
import { southAfricanConfig, isViolation } from "../types";
import type { GameState, RuleConfig } from "../types";

function turnGame(mutate: (c: RuleConfig) => void = () => {}): GameState {
  const cfg = southAfricanConfig(1);
  mutate(cfg);
  let g = createGame({ seed: "nsn", playerIds: ["you", "b", "c", "d"], config: cfg });
  for (let s = 0; s < 4; s++) { const r = applyAction(g, { type: "lockSwap", seat: s }); if (!isViolation(r)) g = r.state; }
  return g;
}
// active seat plays an illegal low card on a K pile.
function setup(noSafety: boolean): GameState {
  const g = turnGame((c) => { c.prison.noSafetyNet = noSafety; });
  const a = g.activeSeat;
  g.seats[a].hand = [{ id: "c4", rank: "4", suit: "S" }, { id: "c9", rank: "9", suit: "H" }];
  g.pile = [{ id: "kp", rank: "K", suit: "D" }]; // 4 cannot beat a K
  g.mustAnswerNomination = false;
  return g;
}

test("toggle ON: an illegal play eats the pile (not a violation)", () => {
  const g = setup(true);
  const a = g.activeSeat;
  const r = applyAction(g, { type: "playCards", seat: a, cardIds: ["c4"], at: 1 });
  expect(isViolation(r)).toBe(false);
  if (isViolation(r)) return;
  const s = r.state;
  expect(s.pile).toEqual([]);                                   // pile eaten
  expect(s.seats[a].hand.some((c) => c.id === "kp")).toBe(true); // pile is now in hand
  expect(s.seats[a].hand.some((c) => c.id === "c4")).toBe(true); // attempted card stays in hand
  expect(s.activeSeat).not.toBe(a);                             // turn passed
  expect(r.events.some((e) => e.type === "MISPLAY_EATEN" && (e).rank === "4")).toBe(true);
});

test("toggle ON: a legal play is unchanged", () => {
  const g = setup(true);
  const a = g.activeSeat;
  g.seats[a].hand.push({ id: "ca", rank: "A", suit: "C" }); // an Ace beats a King
  const r2 = applyAction(g, { type: "playCards", seat: a, cardIds: ["ca"], at: 1 });
  expect(isViolation(r2)).toBe(false);
  if (isViolation(r2)) return;
  expect(r2.state.pile.some((c) => c.id === "ca")).toBe(true);  // the Ace is on the pile (played, not eaten)
  expect(r2.events.some((e) => e.type === "MISPLAY_EATEN")).toBe(false);
});

test("toggle OFF: the same illegal play is still a violation", () => {
  const g = setup(false);
  const a = g.activeSeat;
  const r = applyAction(g, { type: "playCards", seat: a, cardIds: ["c4"], at: 1 });
  expect(isViolation(r)).toBe(true);
});

test("toggle ON: a nomination non-answer eats", () => {
  const g = turnGame((c) => { c.prison.noSafetyNet = true; });
  const a = g.activeSeat;
  g.mustAnswerNomination = true;
  g.seats[a].hand = [{ id: "k1", rank: "K", suit: "S" }]; // K is not an answer rank
  g.pile = [{ id: "ap", rank: "A", suit: "D" }];
  const r = applyAction(g, { type: "playCards", seat: a, cardIds: ["k1"], at: 1 });
  expect(isViolation(r)).toBe(false);
  if (isViolation(r)) return;
  expect(r.events.some((e) => e.type === "MISPLAY_EATEN")).toBe(true);
});

test("legal.allowAnyCard reflects the toggle on your turn", () => {
  const on = setup(true); const off = setup(false);
  // Use the active seat's player ID (seed "nsn" may not make "you" the first active seat)
  const activePlayerId = on.seats[on.activeSeat].playerId;
  expect(legalActions(on, activePlayerId).allowAnyCard).toBe(true);
  expect(legalActions(off, off.seats[off.activeSeat].playerId).allowAnyCard).toBe(false);
});
