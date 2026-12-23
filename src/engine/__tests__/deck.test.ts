import { describe, expect, test } from "vitest";
import { buildDeck } from "../deck";
import { basicConfig, southAfricanConfig } from "../types";

describe("buildDeck", () => {
  test("basic one-deck game has 52 cards, no jokers, unique ids", () => {
    const deck = buildDeck(basicConfig(1));
    expect(deck).toHaveLength(52);
    expect(deck.some((c) => c.rank === "JOKER")).toBe(false);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
  });

  test("two basic decks have 104 cards with unique ids", () => {
    const deck = buildDeck(basicConfig(2));
    expect(deck).toHaveLength(104);
    expect(new Set(deck.map((c) => c.id)).size).toBe(104);
  });

  test("SA variant adds 2 jokers per deck", () => {
    expect(buildDeck(southAfricanConfig(1))).toHaveLength(54);
    const two = buildDeck(southAfricanConfig(2));
    expect(two).toHaveLength(108);
    expect(two.filter((c) => c.rank === "JOKER")).toHaveLength(4);
  });

  test("each deck has 4 of each rank", () => {
    const deck = buildDeck(basicConfig(1));
    expect(deck.filter((c) => c.rank === "10")).toHaveLength(4);
    expect(deck.filter((c) => c.rank === "A")).toHaveLength(4);
  });
});
