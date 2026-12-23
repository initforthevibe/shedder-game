import { describe, expect, test } from "vitest";
import { CONFETTI_COLORS, CONFETTI_MS, CONFETTI_PIECES, wonNow } from "../moments/confetti";

describe("wonNow", () => {
  test("first out of the game", () => {
    expect(wonNow({ prevFinished: [], finished: ["me"], myId: "me" })).toBe(true);
  });
  test("a two-player game that ends at once", () => {
    expect(wonNow({ prevFinished: [], finished: ["me", "x"], myId: "me" })).toBe(true);
  });
  test("someone else is first", () => {
    expect(wonNow({ prevFinished: [], finished: ["x"], myId: "me" })).toBe(false);
  });
  test("already first before (reload, or a later finisher joins)", () => {
    expect(wonNow({ prevFinished: ["me"], finished: ["me", "x"], myId: "me" })).toBe(false);
  });
  test("second out is not a win", () => {
    expect(wonNow({ prevFinished: ["x"], finished: ["x", "me"], myId: "me" })).toBe(false);
  });
  test("spectators never win", () => {
    expect(wonNow({ prevFinished: [], finished: ["me"], myId: null })).toBe(false);
  });
  test("a round change (full list to empty) is not a win", () => {
    expect(wonNow({ prevFinished: ["me", "x"], finished: [], myId: "me" })).toBe(false);
  });
});

describe("CONFETTI_PIECES", () => {
  test("40 to 60 pieces", () => {
    expect(CONFETTI_PIECES.length).toBeGreaterThanOrEqual(40);
    expect(CONFETTI_PIECES.length).toBeLessThanOrEqual(60);
  });
  test("every piece starts on screen and uses the felt palette", () => {
    for (const p of CONFETTI_PIECES) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(CONFETTI_COLORS).toContain(p.color);
    }
  });
  test("every piece has landed before the confetti ends", () => {
    for (const p of CONFETTI_PIECES) expect((p.delay + p.duration) * 1000).toBeLessThanOrEqual(CONFETTI_MS);
  });
  test("uses all six colours and both shapes", () => {
    expect(new Set(CONFETTI_PIECES.map((p) => p.color)).size).toBe(6);
    expect(new Set(CONFETTI_PIECES.map((p) => p.shape)).size).toBe(2);
  });
});
