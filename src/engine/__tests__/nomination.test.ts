// src/engine/__tests__/nomination.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { legalActions } from "../legal";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const sa = southAfricanConfig(2);

function nominationState() {
  return makeState({
    config: sa,
    seats: [
      seat("a", { hand: [c("AS"), c("4S")] }),
      seat("b", { hand: [c("2D"), c("KD")] }),
      seat("c", { hand: [c("KH"), c("9H")] }),
    ],
    pile: [c("KC")],
  });
}

describe("ace nomination", () => {
  test("playing an Ace opens the nomination phase", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    expect(next.phase).toBe("aceNomination");
    expect(next.interrupt).toMatchObject({ kind: "nomination", nominator: 0 });
    expect(next.activeSeat).toBe(0); // still the nominator until they point
  });

  test("nominate moves the turn to the target with the answer constraint", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    const r = applyAction(s, { type: "nominate", seat: 0, targetSeat: 2 });
    s = unwrap(r);
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(2);
    expect(s.mustAnswerNomination).toBe(true);
    expect(s.interrupt).toBeNull();
    if (!isViolation(r)) {
      expect(r.events).toContainEqual({ type: "NOMINATED", bySeat: 0, targetSeat: 2 });
    }
  });

  test("nomination rejects: wrong seat, out target, wrong phase", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    expect(isViolation(applyAction(s, { type: "nominate", seat: 1, targetSeat: 2 }))).toBe(true);
    expect(isViolation(applyAction(g, { type: "nominate", seat: 0, targetSeat: 1 }))).toBe(true); // not in phase
  });

  test("the Ace player can nominate themselves (must then answer their own Ace)", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    // self-nomination is legal and offered
    expect(legalActions(s, s.seats[0].playerId).nominationTargets).toContain(0);
    const r = applyAction(s, { type: "nominate", seat: 0, targetSeat: 0 });
    const next = unwrap(r);
    expect(next.phase).toBe("turn");
    expect(next.activeSeat).toBe(0);
    expect(next.mustAnswerNomination).toBe(true);
    if (!isViolation(r)) expect(r.events).toContainEqual({ type: "NOMINATED", bySeat: 0, targetSeat: 0 });
  });

  test("the nominated player can answer with a 2 (wild) and play continues from them", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    const two = s.seats[1].hand.find((x) => x.rank === "2")!;
    s = unwrap(applyAction(s, { type: "playCards", seat: 1, cardIds: [two.id] }));
    expect(s.mustAnswerNomination).toBe(false);
    expect(s.activeSeat).toBe(2); // continues from the nominated player in direction
  });

  test("a non-answer rank is rejected while the constraint is active", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    const king = s.seats[1].hand.find((x) => x.rank === "K")!;
    expect(isViolation(applyAction(s, { type: "playCards", seat: 1, cardIds: [king.id] }))).toBe(true);
  });

  test("eating the pile answers the nomination", () => {
    const g = nominationState();
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 2 }));
    s = unwrap(applyAction(s, { type: "pickUpPile", seat: 2 }));
    expect(s.mustAnswerNomination).toBe(false);
    expect(s.seats[2].hand.length).toBeGreaterThan(2); // ate KC + AS
  });

  test("answering with an Ace chains a new nomination", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("AS"), c("4S")] }),
        seat("b", { hand: [c("AD"), c("KD")] }),
        seat("c", { hand: [c("KH")] }),
      ],
    });
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    const ace2 = s.seats[1].hand.find((x) => x.rank === "A")!;
    s = unwrap(applyAction(s, { type: "playCards", seat: 1, cardIds: [ace2.id] }));
    expect(s.phase).toBe("aceNomination");
    expect(s.interrupt).toMatchObject({ kind: "nomination", nominator: 1 });
    expect(s.mustAnswerNomination).toBe(false);
  });

  test("with nominateA off (basic), an Ace is just the highest card", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("AS"), c("4S")] }), seat("b", { hand: [c("KD")] })],
    });
    const ace = g.seats[0].hand[0];
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    expect(next.phase).toBe("turn");
    expect(next.activeSeat).toBe(1);
  });

  test("multiple Aces in one play trigger exactly one nomination", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("AS"), c("AD"), c("4S")] }),
        seat("b", { hand: [c("KD")] }),
        seat("c", { hand: [c("KH")] }),
      ],
    });
    const ids = g.seats[0].hand.filter((x) => x.rank === "A").map((x) => x.id);
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(s.phase).toBe("aceNomination");
    expect(s.interrupt).toMatchObject({ kind: "nomination", nominator: 0 });
  });

  test("a blind flip answers a nomination: matching rank plays, otherwise eats pile + card", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("AS")], faceUp: [c("4H")] }), // stays in, has faceUp left
        seat("b", { hole: [c("KD")] }), // K is not an answer rank → must eat
        seat("c", { hand: [c("KH")] }),
      ],
      pile: [c("KC")],
    });
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    s = unwrap(applyAction(s, { type: "blindFlip", seat: 1, holeIndex: 0 }));
    expect(s.seats[1].hand.length).toBe(3); // KC + AS + flipped KD
    expect(s.mustAnswerNomination).toBe(false);
  });
});

// Owner rule 2026-11-15: going out on Aces still nominates (four Aces burn instead, no nomination).
describe("nominating on the way out", () => {
  function lastAces(n: number) {
    const aces = ["AS", "AH", "AD"].slice(0, n).map(c);
    return makeState({
      config: sa,
      seats: [seat("a", { hand: aces }), seat("b", { hand: [c("KD"), c("9H")] }), seat("c", { hand: [c("KH")] })],
      pile: [c("6S")],
      drawPile: [],
    });
  }

  for (const n of [1, 2, 3]) {
    test(`${n} last Ace(s): you go out and still pick who answers (only players still in)`, () => {
      const g = lastAces(n);
      const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: g.seats[0].hand.map((x) => x.id), at: 1000 }));
      expect(s.seats[0].out).toBe(true);
      expect(s.phase).toBe("aceNomination");
      expect(s.interrupt).toMatchObject({ kind: "nomination", nominator: 0 });
      expect(legalActions(s, "a").nominationTargets).toEqual([1, 2]);
      const after = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 2, at: 1500 }));
      expect(after.activeSeat).toBe(2);
      expect(after.mustAnswerNomination).toBe(true);
    });
  }

  test("going out on Aces heads-up ends the game: nothing to nominate", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("AS")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("6S")],
      drawPile: [],
    });
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    expect(s.phase).toBe("finished");
  });

  test("four Aces still burn and the player goes again, without a nomination", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("AS"), c("AH"), c("AD"), c("AC"), c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("6S")],
      drawPile: [],
    });
    const ids = g.seats[0].hand.filter((x) => x.rank === "A").map((x) => x.id);
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids, at: 1000 }));
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(0);
    expect(s.pile).toHaveLength(0);
  });
});
