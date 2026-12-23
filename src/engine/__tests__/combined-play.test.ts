import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { legalActions } from "../legal";
import { basicConfig, isViolation } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

// p0 to act, empty draw pile so an emptied hand is not refilled.
function state(over: Partial<GameState> = {}): GameState {
  return makeState({ config: basicConfig(1), drawPile: [], ...over });
}

describe("Rule A — combined hand + tableau play", () => {
  test("legalActions exposes same-rank tableau cards when the whole hand is one legal rank", () => {
    const g = state({
      seats: [seat("p0", { hand: [c("2S"), c("2D")], faceUp: [c("2H"), c("9C")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const legal = legalActions(g, "p0");
    const ids = new Set(legal.playableCardIds);
    expect(ids.has(g.seats[0].hand[0].id)).toBe(true);  // 2S
    expect(ids.has(g.seats[0].hand[1].id)).toBe(true);  // 2D
    expect(ids.has(g.seats[0].faceUp[0].id)).toBe(true); // tableau 2H now co-playable
    expect(ids.has(g.seats[0].faceUp[1].id)).toBe(false); // tableau 9C is a different rank
  });

  test("does NOT expose tableau cards when the hand is mixed rank", () => {
    const g = state({
      seats: [seat("p0", { hand: [c("2S"), c("7D")], faceUp: [c("2H")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const legal = legalActions(g, "p0");
    expect(legal.playableCardIds.includes(g.seats[0].faceUp[0].id)).toBe(false);
  });

  test("playing hand 2,2 + tableau 2 empties the hand and consumes the tableau card", () => {
    const g = state({
      seats: [seat("p0", { hand: [c("2S"), c("2D")], faceUp: [c("2H"), c("9C")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const ids = [g.seats[0].hand[0].id, g.seats[0].hand[1].id, g.seats[0].faceUp[0].id];
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.seats[0].hand).toHaveLength(0);
    expect(next.seats[0].faceUp.map((x) => x.rank)).toEqual(["9"]); // only the 2H left the tableau
    expect(next.pile).toHaveLength(4); // 4C + three 2s
  });

  test("rejects a combined play that would leave hand cards behind", () => {
    const g = state({
      seats: [seat("p0", { hand: [c("2S"), c("2D"), c("7H")], faceUp: [c("2H")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const ids = [g.seats[0].hand[0].id, g.seats[0].hand[1].id, g.seats[0].faceUp[0].id]; // leaves the 7H
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: ids });
    expect(isViolation(r)).toBe(true);
  });

  test("combined play with an illegal shared rank is still rejected (does not bypass canPlayRank)", () => {
    // top is 9; a combined run of 4s cannot beat it
    const g = state({
      seats: [seat("p0", { hand: [c("4S")], faceUp: [c("4H")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("9C")],
    });
    const ids = [g.seats[0].hand[0].id, g.seats[0].faceUp[0].id];
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: ids });
    expect(isViolation(r)).toBe(true);
  });

  test("pure tableau play (hand already empty) still works unchanged", () => {
    const g = state({
      seats: [seat("p0", { hand: [], faceUp: [c("2H"), c("2D")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const ids = g.seats[0].faceUp.map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.seats[0].faceUp).toHaveLength(0);
  });

  test("combined four-of-a-kind burns across zones and the player goes again", () => {
    const g = state({
      seats: [seat("p0", { hand: [c("2S"), c("2D"), c("2H")], faceUp: [c("2C"), c("9D")] }), seat("p1", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    const ids = [...g.seats[0].hand.map((x) => x.id), g.seats[0].faceUp[0].id]; // three hand 2s + tableau 2C
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.pile).toHaveLength(0);       // four 2s burned the pile
    expect(next.activeSeat).toBe(0);          // burner goes again
    expect(next.seats[0].hand).toHaveLength(0);
    expect(next.seats[0].faceUp.map((x) => x.rank)).toEqual(["9"]); // only the 2C left the tableau
  });
});
