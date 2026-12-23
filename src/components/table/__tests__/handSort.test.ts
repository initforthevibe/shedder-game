import { expect, test } from "vitest";
import type { Card } from "@/engine/types";
import { SORT_OPTIONS, handToolsActive, handToolsLabel, sortHand } from "../handSort";

const c = (id: string, rank: Card["rank"]): Card => ({ id, rank, suit: rank === "JOKER" ? "X" : "S" });
const hand = [c("a", "10"), c("b", "3"), c("c", "JOKER"), c("d", "2"), c("e", "A"), c("f", "K"), c("g", "7")];

test("Low to high is the normal rank order, 2 up to A, jokers after the Ace", () => {
  expect(sortHand(hand, "asc").map((x) => x.rank)).toEqual(["2", "3", "7", "10", "K", "A", "JOKER"]);
});
test("High to low is the exact reverse: jokers, then A down to 2", () => {
  expect(sortHand(hand, "desc").map((x) => x.rank)).toEqual(["JOKER", "A", "K", "10", "7", "3", "2"]);
});
test("every rank in order, picture cards between 10 and A", () => {
  const all = (["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"] as const).map((r, i) => c(`r${i}`, r));
  expect(sortHand(all, "asc").map((x) => x.rank)).toEqual(["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]);
});
test("deal keeps order and nothing is mutated", () => {
  const before = hand.map((x) => x.id);
  sortHand(hand, "asc");
  sortHand(hand, "desc");
  expect(hand.map((x) => x.id)).toEqual(before);
  expect(sortHand(hand, "deal").map((x) => x.id)).toEqual(before);
});
test("the Order choices, left to right", () => {
  expect(SORT_OPTIONS.map((o) => o.mode)).toEqual(["deal", "asc", "desc"]);
  expect(SORT_OPTIONS.map((o) => o.label)).toEqual(["As dealt", "Low → high", "High → low"]);
});

test("the Hand key: a dot while sorted or grouped, and a spoken name that says what is on", () => {
  expect(handToolsActive("deal", false)).toBe(false);
  expect(handToolsActive("asc", false)).toBe(true);
  expect(handToolsActive("deal", true)).toBe(true);
  expect(handToolsLabel("deal", false)).toBe("Hand: sort and group");
  expect(handToolsLabel("desc", true)).toBe("Hand: sorted high to low, grouped by rank");
  expect(handToolsLabel("deal", true)).toBe("Hand: grouped by rank");
});

test("small hands sort too (2 to 7 cards), jokers last, ids kept", () => {
  const two = [c("x", "K"), c("y", "4")];
  expect(sortHand(two, "asc").map((x) => x.id)).toEqual(["y", "x"]);
  expect(sortHand(two, "desc").map((x) => x.id)).toEqual(["x", "y"]);
  const three = [c("p", "JOKER"), c("q", "9"), c("r", "9")];
  expect(sortHand(three, "asc").map((x) => x.id)).toEqual(["q", "r", "p"]);
  expect(sortHand([c("z", "5")], "asc").map((x) => x.id)).toEqual(["z"]);
});
