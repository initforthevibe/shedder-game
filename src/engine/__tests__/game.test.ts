import { describe, expect, test } from "vitest";
import { createGame } from "../game";
import { basicConfig } from "../types";

describe("createGame", () => {
  test("deals 3 hole + 3 faceUp + 3 hand per player, rest is draw pile", () => {
    const g = createGame({ seed: "s1", playerIds: ["a", "b", "c"], config: basicConfig(1) });
    expect(g.seats).toHaveLength(3);
    for (const s of g.seats) {
      expect(s.hand).toHaveLength(3);
      expect(s.faceUp).toHaveLength(3);
      expect(s.hole).toHaveLength(3);
      expect(s.lockedSwap).toBe(false);
    }
    expect(g.drawPile).toHaveLength(52 - 27);
    expect(g.phase).toBe("swap");
    expect(g.activeSeat).toBe(-1);
    expect(g.direction).toBe(1);
    expect(g.version).toBe(0);
  });

  test("same seed deals identically; different seeds differ", () => {
    const opts = { playerIds: ["a", "b"], config: basicConfig(1) };
    const g1 = createGame({ seed: "x", ...opts });
    const g2 = createGame({ seed: "x", ...opts });
    const g3 = createGame({ seed: "y", ...opts });
    expect(g1.seats).toEqual(g2.seats);
    expect(g1.drawPile).toEqual(g2.drawPile);
    expect(g1.seats).not.toEqual(g3.seats);
  });

  test("enforces player limits: 1 deck 2-5 players, 2 decks 2-10", () => {
    const six = ["a", "b", "c", "d", "e", "f"];
    expect(() => createGame({ seed: "s", playerIds: six, config: basicConfig(1) })).toThrow();
    expect(() => createGame({ seed: "s", playerIds: six, config: basicConfig(2) })).not.toThrow();
    expect(() => createGame({ seed: "s", playerIds: ["a"], config: basicConfig(1) })).toThrow();
    const eleven = Array.from({ length: 11 }, (_, i) => `p${i}`);
    expect(() => createGame({ seed: "s", playerIds: eleven, config: basicConfig(2) })).toThrow();
  });

  test("ten players fit two decks", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const g = createGame({ seed: "s", playerIds: ten, config: basicConfig(2) });
    expect(g.drawPile).toHaveLength(104 - 90);
  });
});
