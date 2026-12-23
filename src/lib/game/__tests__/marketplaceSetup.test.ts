import { describe, expect, it } from "vitest";
import { presetRuleset } from "../customRuleset";
import type { PublishedRuleset } from "../marketplace";
import { SETUP_MARKET_ROWS, setupMarketRows, setupMarketUrl } from "../marketplaceSetup";

const make = (i: number, over: Partial<PublishedRuleset> = {}): PublishedRuleset => ({
  id: `p${i}`,
  name: `Ruleset ${i}`,
  ruleset: presetRuleset("standard"),
  author: "Marnie",
  votes: 1,
  voted: false,
  mine: false,
  official: false,
  featured: false,
  createdAt: "2026-11-10T10:00:00Z",
  ...over,
});

describe("marketplace in the setup", () => {
  it("shows an official ruleset under shithead.eu", () => {
    const [row] = setupMarketRows([make(1, { author: null, official: true })]);
    expect(row.author).toBe("shithead.eu");
    expect(row.official).toBe(true);
  });

  it("carries the house line and the Featured flag; an older ruleset has no house line", () => {
    const house = { level: "expert" as const, prison: { tableLock: true } } as never;
    const [old, withHouse] = setupMarketRows([make(1, { featured: true }), make(2, { ruleset: { ...presetRuleset("standard"), house } })]);
    expect(old).toMatchObject({ house: null, featured: true });
    expect(withHouse.house).toBe("Stealing · Table lock · Expert");
    expect(withHouse.featured).toBe(false);
  });

  it("always asks for the popular listing", () => {
    expect(setupMarketUrl()).toBe("/api/rulesets/published?sort=popular");
    expect(setupMarketUrl("new")).toBe("/api/rulesets/published?sort=new");
  });

  it("shows at most the top ten rows, in listing order", () => {
    const rows = setupMarketRows(Array.from({ length: 14 }, (_, i) => make(i)));
    expect(rows).toHaveLength(SETUP_MARKET_ROWS);
    expect(rows[0].id).toBe("p0");
  });

  it("builds the row text", () => {
    const [a, b, c] = setupMarketRows([make(1, { votes: 1 }), make(2, { author: null, votes: 7 }), make(3, { mine: true })]);
    expect(a).toMatchObject({ votes: "1 vote", author: "Marnie", line: "Reset 2 · Mirror 5 · Lower-than 7 · Burn 10 · No jokers" });
    expect(b).toMatchObject({ votes: "7 votes", author: "Removed player" });
    expect(c.author).toBe("you");
  });

  it("is empty for an empty listing", () => {
    expect(setupMarketRows([])).toEqual([]);
  });
});
