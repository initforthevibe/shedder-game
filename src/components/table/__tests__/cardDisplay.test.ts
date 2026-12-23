import { expect, test } from "vitest";
import { cardDisplay, cardText } from "../cardDisplay";

test("red card", () => {
  expect(cardDisplay({ id: "x1", rank: "8", suit: "D" })).toEqual({ rank: "8", suit: "♦", red: true, joker: false, label: "8 of diamonds" });
});
test("black card, face rank name", () => {
  expect(cardDisplay({ id: "x2", rank: "7", suit: "S" })).toMatchObject({ suit: "♠", red: false, label: "7 of spades" });
  expect(cardDisplay({ id: "x3", rank: "K", suit: "C" })).toMatchObject({ suit: "♣", label: "king of clubs" });
});
test("joker", () => {
  expect(cardDisplay({ id: "j", rank: "JOKER", suit: "X" })).toEqual({ rank: "Joker", suit: null, red: false, joker: true, label: "Joker" });
});
test("never reads the id", () => {
  expect(cardDisplay({ id: "garbage", rank: "10", suit: "H" })).toMatchObject({ rank: "10", suit: "♥", red: true });
});
test("cardText", () => {
  expect(cardText({ id: "a", rank: "8", suit: "D" })).toBe("8♦");
  expect(cardText({ id: "j", rank: "JOKER", suit: "X" })).toBe("Joker");
});
