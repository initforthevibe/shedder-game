import { expect, test } from "vitest";
import { applyAction, REVEAL_HOLD_MS } from "../apply";
import { createGame } from "../game";
import { southAfricanConfig, isViolation } from "../types";
import type { Card, GameState } from "../types";
import { SHOWDOWN_PAYOFF_MS, SHOWDOWN_SUSPENSE_MS } from "@/components/table/moments/showdown";

const TURN_MS = 30000;
const AT = 1000;

function turnGame(): GameState {
  const cfg = southAfricanConfig(1);
  cfg.timers.turnMs = TURN_MS;
  let g = createGame({ seed: "reveal", playerIds: ["a", "b", "c", "d"], config: cfg });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (!isViolation(r)) g = r.state;
  }
  g.mustAnswerNomination = false;
  return g;
}

/** The active seat holds only `hole` (face down) and flips the first one on `pile`. */
function flip(hole: Card[], pile: Card[]) {
  const g = turnGame();
  const a = g.activeSeat;
  g.seats[a].hand = [];
  g.seats[a].faceUp = [];
  g.seats[a].hole = hole;
  g.pile = pile;
  const r = applyAction(g, { type: "blindFlip", seat: a, holeIndex: 0, at: AT });
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

const four: Card = { id: "c4", rank: "4", suit: "S" };
const nine: Card = { id: "c9", rank: "9", suit: "H" };
const king: Card = { id: "kp", rank: "K", suit: "D" };

test("the client reveal lasts exactly the hold the engine adds", () => {
  expect(SHOWDOWN_SUSPENSE_MS + SHOWDOWN_PAYOFF_MS).toBe(REVEAL_HOLD_MS);
});

test("last-card flip that plays: the next turn clock starts after the reveal", () => {
  const s = flip([four], []);
  expect(s.turnDeadline).toBe(AT + TURN_MS + REVEAL_HOLD_MS);
});

test("last-card flip that eats the pile: same hold", () => {
  const s = flip([four], [king]);
  expect(s.turnDeadline).toBe(AT + TURN_MS + REVEAL_HOLD_MS);
});

test("a flip that is not the last card gets no hold", () => {
  const s = flip([four, nine], []);
  expect(s.turnDeadline).toBe(AT + TURN_MS);
});
