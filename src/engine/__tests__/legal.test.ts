import { describe, expect, test } from "vitest";
import { legalActions } from "../legal";
import { c, makeState, seat } from "./helpers";

describe("legalActions", () => {
  test("on your turn: playable card ids from your hand + pickup", () => {
    const nine = c("9H"); const four = c("4S"); const five = c("5D");
    const g = makeState({
      seats: [seat("a", { hand: [nine, four, five] }), seat("b", { hand: [c("KD")] })],
      pile: [c("8C")],
    });
    const la = legalActions(g, "a");
    expect(la.playableCardIds.sort()).toEqual([nine.id, five.id].sort()); // 4 < 8; 5 is wild
    expect(la.canPickUp).toBe(true);
    expect(la.canBlindFlip).toBe(false);
  });

  test("not your turn or unknown player: nothing is legal", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("9H")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("4C")],
    });
    expect(legalActions(g, "b").playableCardIds).toEqual([]);
    expect(legalActions(g, "b").canPickUp).toBe(false);
    expect(legalActions(g, "stranger").canPickUp).toBe(false);
  });

  test("face-up zone is offered once the hand is empty", () => {
    const up = c("9H");
    const g = makeState({
      seats: [seat("a", { faceUp: [up], hole: [c("4D")] }), seat("b", { hand: [c("KD")] })],
    });
    expect(legalActions(g, "a").playableCardIds).toEqual([up.id]);
  });

  test("hole zone offers blind flip, no card ids (they're secret)", () => {
    const g = makeState({
      seats: [seat("a", { hole: [c("4D"), c("9S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AC")],
    });
    const la = legalActions(g, "a");
    expect(la.canBlindFlip).toBe(true);
    expect(la.playableCardIds).toEqual([]);
    expect(la.canPickUp).toBe(true);
  });

  test("swap phase offers swapping and locking until locked", () => {
    const st = seat("a", { hand: [c("9H")], faceUp: [c("KD")] });
    st.lockedSwap = false;
    const st2 = seat("b", { hand: [c("4D")] });
    st2.lockedSwap = false;
    const g = makeState({ phase: "swap", activeSeat: -1, seats: [st, st2] });
    expect(legalActions(g, "a").canSwap).toBe(true);
    expect(legalActions(g, "a").canLockSwap).toBe(true);
    st.lockedSwap = true;
    expect(legalActions(g, "a").canSwap).toBe(false);
  });

  test("empty pile: every card in zone is playable, pickup is not", () => {
    const four = c("4S");
    const g = makeState({
      seats: [seat("a", { hand: [four] }), seat("b", { hand: [c("KD")] })],
    });
    const la = legalActions(g, "a");
    expect(la.playableCardIds).toEqual([four.id]);
    expect(la.canPickUp).toBe(false);
  });
});
