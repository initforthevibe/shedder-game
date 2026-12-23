import { expect, test } from "vitest";
import { applyAction } from "@/engine/apply";
import { createGame } from "@/engine/game";
import { isViolation, standardConfig } from "@/engine";
import type { Card, GameState } from "@/engine";
import { botMove } from "../botMove";
import { botToAct } from "../botToAct";

const c = (id: string, rank: Card["rank"], suit: Card["suit"] = "S"): Card => ({ id, rank, suit });

/** Bot seat 1 plays a 6 and draws a 6 (DEV-1172); nobody else holds a 6. */
function botDrewMatch(): GameState {
  let g = createGame({ seed: "bot-drawn", playerIds: ["you", "bot-1", "bot-2", "bot-3"], config: standardConfig(1) });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (isViolation(r)) throw new Error(r.error);
    g = r.state;
  }
  g.seats.forEach((seat, i) => (seat.hand = [c(`x${i}a`, "9"), c(`x${i}b`, "4"), c(`x${i}c`, "J")]));
  g.pile = [];
  g.activeSeat = 1;
  g.seats[1].hand = [c("6a", "6"), c("9m", "9", "H"), c("4m", "4", "H")];
  g.drawPile = [...g.drawPile.filter((x) => x.rank !== "6"), c("6d", "6", "D")];
  const r = applyAction(g, { type: "playCards", seat: 1, cardIds: ["6a"], at: 1000 });
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

test("a bot that drew a match is the one to act, and quick-plays it", () => {
  const s = botDrewMatch();
  expect(s.steal?.kind).toBe("drawn");
  expect(botToAct(s)).toBe(1);
  expect(botMove(s, 1)).toEqual({ type: "stealFourKind", seat: 1, cardIds: ["6d"], at: 0 });
});
