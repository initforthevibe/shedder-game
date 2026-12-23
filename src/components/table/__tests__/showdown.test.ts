import { expect, test } from "vitest";
import type { GameEvent } from "@/engine/types";
import {
  SHOWDOWN_PAYOFF_MS,
  SHOWDOWN_SUSPENSE_MS,
  flipOutcome,
  flipWasLastCard,
  isLastCardFlip,
  showdownResult,
  showdownText,
} from "../moments/showdown";

test("timings", () => {
  expect(SHOWDOWN_SUSPENSE_MS).toBe(2500);
  expect(SHOWDOWN_PAYOFF_MS).toBe(2200);
});
test("last card flip needs an empty hand, no face-up and one face-down card", () => {
  expect(isLastCardFlip({ handCount: 0, faceUpCount: 0, holeCount: 1 })).toBe(true);
  expect(isLastCardFlip({ handCount: 0, faceUpCount: 0, holeCount: 2 })).toBe(false);
  expect(isLastCardFlip({ handCount: 1, faceUpCount: 0, holeCount: 1 })).toBe(false);
  expect(isLastCardFlip({ handCount: 0, faceUpCount: 1, holeCount: 1 })).toBe(false);
  expect(isLastCardFlip({ handCount: 0, faceUpCount: 0, holeCount: 0 })).toBe(false);
});
test("result", () => {
  expect(showdownResult("eaten")).toBe("eat");
  expect(showdownResult("played")).toBe("out");
  expect(showdownResult("burned")).toBe("out");
});
test("flipWasLastCard for played and burned flips follows PLAYER_OUT", () => {
  const seat = { handCount: 0, faceUpCount: 0, holeCount: 1 };
  expect(flipWasLastCard({ outcome: "played", wentOut: true, seat })).toBe(true);
  expect(flipWasLastCard({ outcome: "burned", wentOut: true, seat: undefined })).toBe(true);
  expect(flipWasLastCard({ outcome: "played", wentOut: false, seat })).toBe(false);
});
test("flipWasLastCard for a failed flip reads the face-down count in either view", () => {
  // view already after the last flip: pile picked up, nothing face down
  expect(flipWasLastCard({ outcome: "eaten", wentOut: false, seat: { handCount: 5, faceUpCount: 0, holeCount: 0 } })).toBe(true);
  // view still before the last flip
  expect(flipWasLastCard({ outcome: "eaten", wentOut: false, seat: { handCount: 0, faceUpCount: 0, holeCount: 1 } })).toBe(true);
  // after a failed flip with another card left: has the pile in hand
  expect(flipWasLastCard({ outcome: "eaten", wentOut: false, seat: { handCount: 4, faceUpCount: 0, holeCount: 1 } })).toBe(false);
  // before a failed flip with two left
  expect(flipWasLastCard({ outcome: "eaten", wentOut: false, seat: { handCount: 0, faceUpCount: 0, holeCount: 2 } })).toBe(false);
  expect(flipWasLastCard({ outcome: "eaten", wentOut: false, seat: undefined })).toBe(false);
});
test("text", () => {
  expect(showdownText("you", null)).toBe("Your last card…");
  expect(showdownText("Mara", null)).toBe("Mara's last card…");
  expect(showdownText("you", "out")).toBe("You're out!");
  expect(showdownText("Mara", "out")).toBe("Mara is out!");
  expect(showdownText("you", "eat")).toBe("Haha, eat shit!");
  expect(showdownText("Mara", "eat")).toBe("Mara eats the pile");
});

const card = { id: "k", rank: "K", suit: "S" } as const;
test("flipOutcome: failed flip, eaten joker, burn, plain play", () => {
  expect(flipOutcome([{ type: "BLIND_FLIP_FAILED", seat: 1, card }], 1)).toBe("eaten");
  expect(
    flipOutcome([{ type: "PLAYED", seat: 1, cards: [card], blind: true }, { type: "PILE_BURNED", bySeat: 1 }, { type: "JOKER_EATEN", victimSeat: 1, count: 4 }], 1),
  ).toBe("eaten");
  // a joker someone else eats does not make this flip eaten
  expect(
    flipOutcome([{ type: "PLAYED", seat: 1, cards: [card], blind: true }, { type: "PILE_BURNED", bySeat: 1 }, { type: "JOKER_EATEN", victimSeat: 2, count: 4 }], 1),
  ).toBe("burned");
  expect(flipOutcome([{ type: "PLAYED", seat: 1, cards: [card], blind: true }, { type: "PILE_BURNED", bySeat: 1 }], 1)).toBe("burned");
  expect(flipOutcome([{ type: "PLAYED", seat: 1, cards: [card], blind: true }], 1)).toBe("played");
});
test("a last joker the flipper eats is a last-card flip by view counts, for own and other flips", () => {
  const events: GameEvent[] = [{ type: "PLAYED", seat: 1, cards: [card], blind: true }, { type: "PILE_BURNED", bySeat: 1 }, { type: "JOKER_EATEN", victimSeat: 1, count: 3 }];
  const outcome = flipOutcome(events, 1);
  expect(flipWasLastCard({ outcome, wentOut: false, seat: { handCount: 3, faceUpCount: 0, holeCount: 0 } })).toBe(true);
  expect(flipWasLastCard({ outcome, wentOut: false, seat: { handCount: 0, faceUpCount: 0, holeCount: 1 } })).toBe(true);
  expect(flipWasLastCard({ outcome, wentOut: false, seat: { handCount: 3, faceUpCount: 0, holeCount: 1 } })).toBe(false);
});
test("a played flip counts only when the flipper went out", () => {
  expect(flipWasLastCard({ outcome: "burned", wentOut: false, seat: { handCount: 0, faceUpCount: 0, holeCount: 0 } })).toBe(false);
});
