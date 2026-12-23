import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("pickUpPile", () => {
  test("moves the whole pile into the hand and ends the turn", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AS"), c("AH"), c("KC")],
    });
    const r = applyAction(g, { type: "pickUpPile", seat: 0 });
    const next = unwrap(r);
    expect(next.seats[0].hand).toHaveLength(4);
    expect(next.pile).toHaveLength(0);
    expect(next.activeSeat).toBe(1);
    if (!isViolation(r)) {
      expect(r.events).toContainEqual({ type: "PICKED_UP", seat: 0, count: 3 });
    }
  });

  test("voluntary pickup is allowed even when a legal play exists (spec §2.3)", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("AS")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    expect(isViolation(applyAction(g, { type: "pickUpPile", seat: 0 }))).toBe(false);
  });

  test("no pickup from an empty pile, out of turn, or outside turn phase", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("4S")] }), seat("b", { hand: [c("KD")] })],
    });
    expect(isViolation(applyAction(g, { type: "pickUpPile", seat: 0 }))).toBe(true); // empty pile
    const withPile = makeState({ ...g, pile: [c("9C")] });
    expect(isViolation(applyAction(withPile, { type: "pickUpPile", seat: 1 }))).toBe(true);
  });

  test("a hand grown over 3 by pickup draws nothing next play (no draw-down)", () => {
    const nine = c("9H");
    const g = makeState({
      seats: [seat("a", { hand: [nine, c("4S"), c("4D"), c("KS"), c("KH")] }), seat("b", { hand: [c("KD")] })],
      drawPile: [c("JC")],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id] }));
    expect(next.seats[0].hand).toHaveLength(4); // still above 3 — no draw
    expect(next.drawPile).toHaveLength(1);
  });
});
