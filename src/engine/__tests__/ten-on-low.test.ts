import { describe, expect, test } from "vitest";
import { canPlayRank } from "../cards";
import { basicConfig } from "../types";
import { c } from "./helpers";

const withTenOnLow = (on: boolean) => {
  const cfg = basicConfig(1);
  cfg.prison = { ...cfg.prison, tenOnLow: on };
  return cfg;
};

describe("prison rule: tens go low (a 10 only on a 9-or-lower top, never a 7)", () => {
  test("off (default): a 10 plays on every card, a 7 included", () => {
    const cfg = withTenOnLow(false);
    expect(canPlayRank("10", [c("KH")], cfg)).toBe(true); // high card — burns
    expect(canPlayRank("10", [c("AS")], cfg)).toBe(true); // even an Ace
    expect(canPlayRank("10", [c("3D")], cfg)).toBe(true); // low card
    expect(canPlayRank("10", [], cfg)).toBe(true); // empty pile
    expect(canPlayRank("10", [c("7H")], cfg)).toBe(true); // a 7 too (owner, DEV-668)
  });

  test("on: legal on a 9-or-lower top, illegal on a 7 or a high card", () => {
    const cfg = withTenOnLow(true);
    expect(canPlayRank("10", [c("6H")], cfg)).toBe(true); // ≤9
    expect(canPlayRank("10", [c("9H")], cfg)).toBe(true); // 9 itself
    expect(canPlayRank("10", [c("8H")], cfg)).toBe(true);
    expect(canPlayRank("10", [c("7H")], cfg)).toBe(false); // never on a 7
    expect(canPlayRank("10", [c("KH")], cfg)).toBe(false); // high
    expect(canPlayRank("10", [c("JH")], cfg)).toBe(false);
    expect(canPlayRank("10", [], cfg)).toBe(true); // empty pile — anything starts
    expect(canPlayRank("10", [c("2H")], cfg)).toBe(true); // a 2 is low
  });

  test("on: legality of non-10 cards is unchanged", () => {
    const cfg = withTenOnLow(true);
    expect(canPlayRank("K", [c("6H")], cfg)).toBe(true); // K ≥ 6
    expect(canPlayRank("4", [c("6H")], cfg)).toBe(false); // 4 < 6
  });
});
