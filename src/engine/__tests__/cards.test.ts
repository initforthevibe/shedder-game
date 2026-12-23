import { describe, expect, test } from "vitest";
import { canPlayRank, currentZone, effectiveTop, isWild, RANK_VALUE } from "../cards";
import { basicConfig } from "../types";
import type { RuleConfig, SeatState } from "../types";
import { c } from "./helpers";

const cfg = basicConfig(1);
const pile = (...specs: string[]) => specs.map(c); // bottom → top

describe("isWild", () => {
  test("2, 10, JOKER always wild; 5 wild only with mirror toggle", () => {
    expect(isWild("2", cfg)).toBe(true);
    expect(isWild("10", cfg)).toBe(true);
    expect(isWild("JOKER", cfg)).toBe(true);
    expect(isWild("5", cfg)).toBe(true);
    const noMirror: RuleConfig = { ...cfg, powers: { ...cfg.powers, mirror: undefined } };
    expect(isWild("5", noMirror)).toBe(false);
    expect(isWild("A", cfg)).toBe(false);
  });
});

describe("effectiveTop (5-mirror transparency)", () => {
  test("empty pile has no effective top", () => {
    expect(effectiveTop([], cfg)).toBeNull();
  });
  test("plain top card is the effective top", () => {
    expect(effectiveTop(pile("4S", "9H"), cfg)).toBe("9");
  });
  test("5s are transparent: looks down through a stack of 5s", () => {
    expect(effectiveTop(pile("9H", "5S", "5D"), cfg)).toBe("9");
  });
  test("a pile of only 5s is effectively empty", () => {
    expect(effectiveTop(pile("5S", "5D"), cfg)).toBeNull();
  });
  test("with mirror off, a 5 is just a 5", () => {
    const noMirror: RuleConfig = { ...cfg, powers: { ...cfg.powers, mirror: undefined } };
    expect(effectiveTop(pile("9H", "5S"), noMirror)).toBe("5");
  });
});

describe("canPlayRank", () => {
  test("wilds play on anything, including an Ace", () => {
    for (const r of ["2", "5", "10"] as const) {
      expect(canPlayRank(r, pile("AS"), cfg)).toBe(true);
    }
  });
  test("equal or higher beats; lower does not", () => {
    expect(canPlayRank("9", pile("9H"), cfg)).toBe(true);
    expect(canPlayRank("J", pile("9H"), cfg)).toBe(true);
    expect(canPlayRank("4", pile("9H"), cfg)).toBe(false);
  });
  test("anything plays on an empty pile or on a 2", () => {
    expect(canPlayRank("3", [], cfg)).toBe(true);
    expect(canPlayRank("3", pile("AS", "2H"), cfg)).toBe(true);
  });
  test("only an Ace (or wild) beats an Ace", () => {
    expect(canPlayRank("A", pile("AS"), cfg)).toBe(true);
    expect(canPlayRank("K", pile("AS"), cfg)).toBe(false);
  });
  test("under-7: next play must be 7 or lower (wilds exempt via isWild)", () => {
    expect(canPlayRank("7", pile("7S"), cfg)).toBe(true);  // a 7 plays on a 7 (equal is allowed)
    expect(canPlayRank("4", pile("7S"), cfg)).toBe(true);
    expect(canPlayRank("6", pile("7S"), cfg)).toBe(true);
    expect(canPlayRank("9", pile("7S"), cfg)).toBe(false);
    expect(canPlayRank("8", pile("7S"), cfg)).toBe(false); // an 8 is not an escape
    expect(canPlayRank("5", pile("7S"), cfg)).toBe(true);  // wild mirror
    expect(canPlayRank("2", pile("7S"), cfg)).toBe(true);  // a 2 still resets
    expect(canPlayRank("10", pile("7S"), cfg)).toBe(true); // a 10 burns out of a 7 unless Tens go low (DEV-668)
  });
  test("a 5 on a 7 keeps the under-7 constraint alive (spec §2.2)", () => {
    expect(canPlayRank("9", pile("7S", "5D"), cfg)).toBe(false);
    expect(canPlayRank("4", pile("7S", "5D"), cfg)).toBe(true);
  });
  test("after a legal answer to a 7, normal play resumes from that value", () => {
    expect(canPlayRank("9", pile("7S", "4D"), cfg)).toBe(true);
  });
  test("with under7 off, a 7 is a plain ranked card", () => {
    const off: RuleConfig = { ...cfg, powers: { ...cfg.powers, under: undefined } };
    expect(canPlayRank("9", pile("7S"), off)).toBe(true);
    expect(canPlayRank("4", pile("7S"), off)).toBe(false);
  });
  test("3 is the lowest card", () => {
    expect(RANK_VALUE["3"]).toBeLessThan(RANK_VALUE["4"]!);
    expect(canPlayRank("3", pile("4S"), cfg)).toBe(false);
  });
});

describe("currentZone", () => {
  const seat = (hand: number, faceUp: number, hole: number): SeatState => ({
    playerId: "p",
    hand: Array.from({ length: hand }, () => c("9S")),
    faceUp: Array.from({ length: faceUp }, () => c("9S")),
    hole: Array.from({ length: hole }, () => c("9S")),
    lockedSwap: true,
    out: false,
  });
  test("hand before faceUp before hole", () => {
    expect(currentZone(seat(2, 3, 3))).toBe("hand");
    expect(currentZone(seat(0, 3, 3))).toBe("faceUp");
    expect(currentZone(seat(0, 0, 2))).toBe("hole");
  });
});
