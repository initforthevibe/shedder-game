import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("blindFlip", () => {
  test("a playable flip lands on the pile and the turn advances", () => {
    const ace = c("AS");
    const g = makeState({
      seats: [seat("a", { hole: [ace, c("4D")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("9C")],
    });
    // ace is at index 0 in hole array [ace, c("4D")]
    const next = unwrap(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 }));
    expect(next.pile.map((x) => x.id)).toContain(ace.id);
    expect(next.seats[0].hole).toHaveLength(1);
    expect(next.activeSeat).toBe(1);
  });

  test("an unplayable flip eats the pile plus the flipped card (spec §2.3)", () => {
    const four = c("4D");
    const g = makeState({
      seats: [seat("a", { hole: [four] }), seat("b", { hand: [c("KD")] })],
      pile: [c("9C"), c("JC")],
    });
    // four is at index 0 in hole array [four]
    const r = applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 });
    const next = unwrap(r);
    expect(next.seats[0].hand).toHaveLength(3); // pile (2) + flipped card
    expect(next.seats[0].hole).toHaveLength(0);
    expect(next.pile).toHaveLength(0);
    expect(next.activeSeat).toBe(1);
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "BLIND_FLIP_FAILED")).toBe(true);
    }
  });

  test("a blind flip onto an empty pile always succeeds (spec §2.3)", () => {
    const four = c("4D");
    const g = makeState({
      seats: [seat("a", { hole: [four, c("6S")] }), seat("b", { hand: [c("KD")] })],
    });
    // four is at index 0 in hole array [four, c("6S")]
    const next = unwrap(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 }));
    expect(next.pile.map((x) => x.id)).toContain(four.id);
  });

  test("a successful flip tags its PLAYED event as blind (for the reveal UI)", () => {
    const ace = c("AS");
    const g = makeState({
      seats: [seat("a", { hole: [ace, c("4D")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("9C")],
    });
    const r = applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 });
    if (isViolation(r)) throw new Error(r.error);
    const played = r.events.find((e) => e.type === "PLAYED");
    expect(played).toBeDefined();
    expect(played && "blind" in played && played.blind).toBe(true);
  });

  test("a flipped 10 burns and the flipper goes again", () => {
    const ten = c("10S");
    const g = makeState({
      seats: [seat("a", { hole: [ten, c("4D")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AC")],
    });
    // ten is at index 0 in hole array [ten, c("4D")]
    const next = unwrap(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 }));
    expect(next.pile).toHaveLength(0);
    expect(next.activeSeat).toBe(0);
  });

  test("rejected while hand or face-up cards remain", () => {
    const holeCard = c("AS");
    const g = makeState({
      seats: [seat("a", { hand: [c("4D")], hole: [holeCard] }), seat("b", { hand: [c("KD")] })],
    });
    expect(isViolation(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 0 }))).toBe(true);
  });

  test("out-of-range holeIndex returns a violation", () => {
    const ace = c("AS");
    const g = makeState({
      seats: [seat("a", { hole: [ace] }), seat("b", { hand: [c("KD")] })],
    });
    // hole has length 1, so index 5 is out of range
    expect(isViolation(applyAction(g, { type: "blindFlip", seat: 0, holeIndex: 5 }))).toBe(true);
  });
});
