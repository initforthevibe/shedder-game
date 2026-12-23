import { describe, expect, it, test } from "vitest";
import { activeRulesFor } from "../activeRules";
import { basicConfig, southAfricanConfig, standardConfig } from "@/engine";

test("basic shows core cards only; SA adds the action cards + out-of-turn rules", () => {
  const basic = activeRulesFor(basicConfig(1));
  const ranks = basic.cards.map((c) => c.rank);
  expect(ranks).toContain("2"); expect(ranks).toContain("10"); // core
  expect(ranks).not.toContain("8");                            // skip8 off in basic

  const sa = activeRulesFor(southAfricanConfig(1));
  const saRanks = sa.cards.map((c) => c.rank);
  expect(saRanks).toContain("8"); expect(saRanks).toContain("Q"); expect(saRanks).toContain("A"); expect(saRanks).toContain("JOKER");
  expect(sa.extras.some((e) => e.name === "Stealing")).toBe(true);       // fourKindSteal or counterEight
});

describe("Stealing extra", () => {
  it("is one entry on a table with stealing on", () => {
    const stealing = activeRulesFor(standardConfig(1)).extras.filter((e) => e.name === "Stealing");
    expect(stealing).toHaveLength(1);
    expect(stealing[0].effect).toBe("Four of a kind out of turn burns the pile and takes the turn");
  });
  it("is absent with both steal switches off", () => {
    const off = { ...standardConfig(1), cards: { fourKindSteal: false, counterEight: false } };
    expect(activeRulesFor(off).extras.some((e) => e.name === "Stealing")).toBe(false);
  });
  it("names the skip rank for counter-eight when a Skip card is on the table", () => {
    const sa = activeRulesFor(southAfricanConfig(1)).extras.find((e) => e.name === "Stealing")!;
    expect(sa.effect).toBe("Four of a kind out of turn burns the pile and takes the turn; answer a skip with your own 8s");
  });
});

describe("activeRulesFor on a custom table", () => {
  it("keeps the original texts on Standard and Advanced", async () => {
    const { advancedConfig } = await import("@/engine");
    const { CARD_RULES } = await import("@/../content/rules");
    const cards = activeRulesFor(advancedConfig(1)).cards;
    const reverse = cards.find((c) => c.name === "Reverse")!;
    expect(reverse.effect).toBe(CARD_RULES.find((c) => c.name === "Reverse")!.effect);
  });
  it("names the table's own cards when powers move", async () => {
    const { standardConfig } = await import("@/engine");
    const cfg = { ...standardConfig(1), powers: { reset: "2", mirror: "5", under: "3", burn: "10", reverse: "K", nominate: "A" } as const };
    const cards = activeRulesFor({ ...cfg, powers: { ...cfg.powers } }).cards;
    const by = (n: string) => cards.find((c) => c.name === n)!;
    expect(by("Lower-than").card).toBe("3");
    expect(by("Lower-than").effect).toContain("a 3 or lower");
    expect(by("Burn").playsOn).toBe("Anything");
    expect(by("Reverse").effect).not.toMatch(/Queen/);
    expect(by("Nominate").effect).toContain("a 2, 5, A");
    for (const c of cards) expect(c.details).toEqual([]);
    for (const c of cards) expect(`${c.effect} ${c.playsOn}`).not.toMatch(/\b7\b|Queens|under-7/);
  });
});
