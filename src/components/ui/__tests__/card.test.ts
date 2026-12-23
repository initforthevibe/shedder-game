import { describe, expect, it } from "vitest";
import { parseCard } from "../card";

describe("parseCard", () => {
  it("splits rank and suit", () => {
    expect(parseCard("K♠")).toEqual({ rank: "K", suit: "♠", red: false });
    expect(parseCard("10♦")).toEqual({ rank: "10", suit: "♦", red: true });
    expect(parseCard("2♥")).toEqual({ rank: "2", suit: "♥", red: true });
    expect(parseCard("A♣")).toEqual({ rank: "A", suit: "♣", red: false });
  });
  it("returns a joker descriptor for JOKER", () => {
    expect(parseCard("JOKER")).toEqual({ rank: "JOKER", suit: null, red: false, joker: true });
  });
  it("still rejects near-miss joker strings", () => {
    expect(() => parseCard("joker")).toThrow();
  });
  it("rejects input without a known suit", () => {
    expect(() => parseCard("10")).toThrow();
    expect(() => parseCard("")).toThrow();
  });
});
