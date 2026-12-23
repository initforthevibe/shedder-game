import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("playCards", () => {
  test("plays a legal card onto the pile and advances the turn", () => {
    const nine = c("9H");
    const g = makeState({
      seats: [seat("a", { hand: [nine, c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("6C")],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id] }));
    expect(next.pile.map((x) => x.id)).toContain(nine.id);
    expect(next.seats[0].hand).toHaveLength(1);
    expect(next.activeSeat).toBe(1);
  });

  test("draws back up to 3 from the draw pile after playing", () => {
    const nine = c("9H");
    const g = makeState({
      seats: [seat("a", { hand: [nine] }), seat("b", { hand: [c("KD")] })],
      drawPile: [c("4S"), c("6D"), c("JC"), c("QS")],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id] }));
    expect(next.seats[0].hand).toHaveLength(3);
    expect(next.drawPile).toHaveLength(1);
  });

  test("multiples of one value play together; mixed values rejected", () => {
    const a1 = c("9H"); const a2 = c("9D"); const k = c("KD");
    const g = makeState({
      seats: [seat("a", { hand: [a1, a2, k] }), seat("b", { hand: [c("4D")] })],
    });
    const ok = applyAction(g, { type: "playCards", seat: 0, cardIds: [a1.id, a2.id] });
    expect(isViolation(ok)).toBe(false);
    const mixed = applyAction(g, { type: "playCards", seat: 0, cardIds: [a1.id, k.id] });
    expect(isViolation(mixed)).toBe(true);
  });

  test("rejects: not your turn, illegal rank, card not yours, empty play, wrong phase", () => {
    const four = c("4S");
    const g = makeState({
      seats: [seat("a", { hand: [four] }), seat("b", { hand: [c("KD")] })],
      pile: [c("9C")],
    });
    expect(isViolation(applyAction(g, { type: "playCards", seat: 1, cardIds: ["x"] }))).toBe(true);
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [four.id] }))).toBe(true); // 4 < 9
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: ["nope"] }))).toBe(true);
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [] }))).toBe(true);
    const swapPhase = makeState({ ...g, phase: "swap" });
    expect(isViolation(applyAction(swapPhase, { type: "playCards", seat: 0, cardIds: [four.id] }))).toBe(true);
  });

  test("face-up cards play once the hand is empty; hand cards required first", () => {
    const up = c("9H");
    const handCard = c("4D");
    const g = makeState({
      seats: [seat("a", { hand: [handCard], faceUp: [up] }), seat("b", { hand: [c("4D")] })],
    });
    // face-up card while hand is non-empty → violation
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [up.id] }))).toBe(true);
    // empty the hand, then the face-up card is playable
    const afterHand = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [handCard.id] }));
    const backToA = { ...afterHand, activeSeat: 0 };
    const afterUp = unwrap(applyAction(backToA, { type: "playCards", seat: 0, cardIds: [up.id] }));
    expect(afterUp.seats[0].faceUp).toHaveLength(0);
  });

  test("the same card id cannot be played twice in one action", () => {
    const nine = c("9H");
    const g = makeState({
      seats: [seat("a", { hand: [nine, c("4S")] }), seat("b", { hand: [c("KD")] })],
    });
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id, nine.id] });
    expect(isViolation(r)).toBe(true);
  });

  test("hole cards cannot be played via playCards", () => {
    const holeCard = c("AS");
    const g = makeState({
      seats: [seat("a", { hole: [holeCard] }), seat("b", { hand: [c("4D")] })],
    });
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: [holeCard.id] }))).toBe(true);
  });

  test("turn advances respecting direction and skipping players who are out", () => {
    const nine = c("9H");
    const outSeat = seat("b", {});
    outSeat.out = true;
    const g = makeState({
      seats: [seat("a", { hand: [nine, c("4S")] }), outSeat, seat("c", { hand: [c("KD")] })],
    });
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id] }));
    expect(next.activeSeat).toBe(2); // b is skipped
  });
});
