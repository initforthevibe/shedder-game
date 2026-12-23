import { describe, expect, test } from "vitest";
import { MISPLAY_NAME_MAX, misplayToast } from "../moments/eatCopy";

describe("misplayToast", () => {
  test("a short name gets the sticker's own wording", () => {
    expect(misplayToast("Poopy pants")).toBe("Wrong card. Poopy pants eats shit!");
    expect(misplayToast("Old fart")).toBe("Wrong card. Old fart eats shit!");
  });
  test("the longest name that still fits on two lines at 320px", () => {
    expect(MISPLAY_NAME_MAX).toBe(12);
    expect(misplayToast("a".repeat(12))).toBe(`Wrong card. ${"a".repeat(12)} eats shit!`);
  });
  test("a longer name keeps the shorter current copy", () => {
    expect(misplayToast("Captain Neckbeard")).toBe("Wrong card, Captain Neckbeard!");
    expect(misplayToast("a".repeat(24))).toBe(`Wrong card, ${"a".repeat(24)}!`);
  });
  test("an empty name falls back to Someone", () => {
    expect(misplayToast("  ")).toBe("Wrong card. Someone eats shit!");
  });
});
