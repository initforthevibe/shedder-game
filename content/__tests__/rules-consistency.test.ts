// content/__tests__/rules-consistency.test.ts
import { describe, expect, test } from "vitest";
import { CARD_RULES, QUICK_REF, VARIANTS } from "../rules";
import { isWild } from "../../src/engine/cards";
import { answersNomination, isPlain, jokerCount, naturalValue, powerOf, POWER_RANKS } from "../../src/engine/powers";
import { basicConfig, southAfricanConfig } from "../../src/engine/types";
import type { Rank, RuleConfig } from "../../src/engine/types";

const basic = basicConfig(1);
const sa = southAfricanConfig(1);

/** Whether this rules-page card has its power (or, for the joker, any jokers) in a config. */
const active = (rank: Rank, cfg: RuleConfig) => (rank === "JOKER" ? jokerCount(cfg) > 0 : powerOf(rank, cfg) !== null);

describe("website rules content matches the engine", () => {
  test("core cards are exactly the specials active under the basic preset", () => {
    const coreRanks = CARD_RULES.filter((c) => c.variant === "core").map((c) => c.rank).sort();
    expect(coreRanks).toEqual(["10", "2", "5", "7"]);
    // Standard (basic): exactly 2 reset, 5 mirror, 7 under, 10 burn; no 8 / Q / A powers, no jokers.
    for (const r of ["2", "5", "7", "10"] as const) expect(active(r, basic), r).toBe(true);
    for (const r of ["8", "Q", "A", "JOKER"] as const) expect(active(r, basic), r).toBe(false);
  });

  test("SA cards are exactly the powers the Advanced (SA) preset adds", () => {
    const saRanks = CARD_RULES.filter((c) => c.variant === "sa").map((c) => c.rank);
    for (const rank of saRanks) {
      expect(active(rank, sa), `${rank} not enabled by the Advanced preset`).toBe(true);
      expect(active(rank, basic), `${rank} should not be in Standard`).toBe(false);
    }
    expect(saRanks.sort()).toEqual(["8", "A", "JOKER", "Q"]);
  });

  test("'plays on: Anything' matches engine wildness; ranked cards are not wild", () => {
    for (const c of CARD_RULES) {
      const cfg = c.variant === "core" ? basic : sa;
      const wildInEngine = isWild(c.rank, cfg);
      const wildOnSite = c.playsOn === "Anything";
      expect(wildOnSite, `${c.rank}: site says '${c.playsOn}', engine isWild=${wildInEngine}`).toBe(wildInEngine);
    }
  });

  test("the Ace's answer set matches the engine (Advanced: 2, 5, Ace, Joker)", () => {
    const ace = CARD_RULES.find((c) => c.rank === "A")!;
    for (const rank of ["2", "5", "Ace", "Joker"]) {
      expect(ace.effect).toContain(rank);
    }
    const answers = (["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "JOKER"] as Rank[]).filter((r) => answersNomination(r, sa));
    expect(answers.sort()).toEqual(["2", "5", "A", "JOKER"].sort());
  });

  test("with the standard powers the 3 is the lowest card without a power (the 2 is the reset)", () => {
    const plain = POWER_RANKS.filter((r) => isPlain(r, basic));
    expect(Math.min(...plain.map(naturalValue))).toBe(naturalValue("3"));
  });

  test("quick reference covers every special card plus plain ranks and four-of-a-kind", () => {
    expect(QUICK_REF.filter((r) => r.variant === "core")).toHaveLength(4);
    expect(QUICK_REF.filter((r) => r.variant === "sa")).toHaveLength(4);
    expect(QUICK_REF.some((r) => r.card.includes("3"))).toBe(true);
    expect(QUICK_REF.some((r) => r.card === "4×")).toBe(true);
  });

  test("variants section lists Core and Expansion Pack with the right card sets", () => {
    const core = VARIANTS.find((v) => v.name === "Core")!;
    const sa = VARIANTS.find((v) => v.name === "Expansion Pack")!;
    expect(core.cards).toBe("2 · 5 · 7 · 10");
    for (const label of ["8", "Q", "A"]) expect(sa.cards).toContain(label);
  });
});
