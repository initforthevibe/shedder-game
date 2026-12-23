// src/engine/__tests__/joker.test.ts
import { describe, expect, test } from "vitest";
import { applyAction, resolveJokerStandoff } from "../apply";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const sa = southAfricanConfig(2);

describe("joker standoff", () => {
  function standoffState() {
    return makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("JOKER"), c("4S")] }),
        seat("b", { hand: [c("KD"), c("KH")] }),
        seat("c", { hand: [c("JOKER"), c("9H")] }),
        seat("d", { hand: [c("JOKER"), c("6H")] }),
      ],
      pile: [c("KC"), c("AC")],
    });
  }

  test("playing a joker opens the standoff targeting the next player", () => {
    const g = standoffState();
    const joker = g.seats[0].hand[0];
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 });
    const s = unwrap(r);
    expect(s.phase).toBe("jokerStandoff");
    expect(s.interrupt).toMatchObject({ kind: "joker", chain: [0], deadline: 1000 + sa.timers.jokerMs });
    if (!isViolation(r)) {
      expect(r.events).toContainEqual({ type: "JOKER_THROWN", bySeat: 0, targetSeat: 1 });
    }
  });

  test("two jokers in one play are rejected", () => {
    const g = standoffState();
    g.seats[0].hand.push(c("JOKER"));
    const ids = g.seats[0].hand.filter((x) => x.rank === "JOKER").map((x) => x.id);
    expect(isViolation(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }))).toBe(true);
  });

  test("uncountered: the next player eats pile + joker, then is skipped (play continues after the victim)", () => {
    const g = standoffState();
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    const events: Parameters<typeof resolveJokerStandoff>[1] = [];
    resolveJokerStandoff(s, events);
    expect(s.seats[1].hand).toHaveLength(2 + 2); // KD,KH + KC,AC (the joker burned)
    expect(s.pile).toHaveLength(0);
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(2); // victim (seat 1) ate → skipped, play passes to seat 2
    expect(events).toContainEqual({ type: "JOKER_EATEN", victimSeat: 1, count: 2 });
  });

  // Jokers leave the game silently: they go to the burned pile, but no PILE_BURNED is announced
  // (no "Burned!" sticker, no wow, no "burned the pile" log line). A real burn (10, four of a kind,
  // the dormant four-stacked-jokers case) still announces itself.
  describe("joker burns are silent", () => {
    const noBurnEvent = (events: readonly { type: string }[]) =>
      expect(events.some((e) => e.type === "PILE_BURNED")).toBe(false);

    test("a stand-off that ends in eating", () => {
      const g = standoffState();
      const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
      const events: Parameters<typeof resolveJokerStandoff>[1] = [];
      resolveJokerStandoff(s, events);
      expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
      noBurnEvent(events);
    });

    test("Rule 2: a last joker on a non-empty pile, eaten by the thrower", () => {
      const g = makeState({
        config: sa,
        seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("KH")] })],
        pile: [c("KC"), c("9D")],
      });
      const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 });
      if (isViolation(r)) throw new Error(r.error);
      expect(r.state.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
      noBurnEvent(r.events);
    });

    test("Rule 3+4: a last joker on an empty table, going out", () => {
      const g = makeState({
        config: sa,
        seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("KH")] })],
        pile: [],
      });
      const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 });
      if (isViolation(r)) throw new Error(r.error);
      expect(r.state.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
      noBurnEvent(r.events);
    });
  });

  // The receiver may accept early instead of waiting out the window: the same result as a timeout.
  describe("acceptJoker", () => {
    function thrown() {
      const g = standoffState();
      return unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    }

    test("the receiver eats at once, exactly as when the window runs out", () => {
      const viaTimeout = thrown();
      const timeoutEvents: Parameters<typeof resolveJokerStandoff>[1] = [];
      resolveJokerStandoff(viaTimeout, timeoutEvents);

      const r = applyAction(thrown(), { type: "acceptJoker", seat: 1, at: 2000 });
      if (isViolation(r)) throw new Error(r.error);
      expect(r.state.phase).toBe("turn");
      // Same cards (by rank and suit: each table gets fresh card ids from the helper).
      const cards = (h: { rank: string; suit: string }[]) => h.map((x) => x.rank + x.suit).sort();
      expect(cards(r.state.seats[1].hand)).toEqual(cards(viaTimeout.seats[1].hand));
      expect(r.state.activeSeat).toBe(viaTimeout.activeSeat);
      expect(r.state.pile).toHaveLength(0);
      expect(r.state.interrupt).toBeNull();
      expect(r.events).toEqual(timeoutEvents);
    });

    test("after a counter, the new receiver (the previous thrower) may accept", () => {
      const s = thrown();
      // c (seat 2) counters: the chain is [a, c], so a, the first thrower, now eats.
      const s2 = unwrap(applyAction(s, { type: "counterJoker", seat: 2, cardId: s.seats[2].hand.find((x) => x.rank === "JOKER")!.id, at: 1500 }));
      expect(isViolation(applyAction(s2, { type: "acceptJoker", seat: 1, at: 1600 }))).toBe(true);
      const r = applyAction(s2, { type: "acceptJoker", seat: 0, at: 1600 });
      expect(isViolation(r)).toBe(false);
    });

    test("only the receiver, and only during a stand-off", () => {
      const s = thrown();
      expect(isViolation(applyAction(s, { type: "acceptJoker", seat: 0, at: 1500 }))).toBe(true); // the thrower
      expect(isViolation(applyAction(s, { type: "acceptJoker", seat: 2, at: 1500 }))).toBe(true); // a bystander
      expect(isViolation(applyAction(standoffState(), { type: "acceptJoker", seat: 1, at: 1500 }))).toBe(true); // no stand-off
    });
  });

  test("counter redirects onto the previous joker player; counter-of-counter redirects again", () => {
    const g = standoffState();
    const joker = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    // c counters out of turn
    const cJoker = s.seats[2].hand.find((x) => x.rank === "JOKER")!;
    const r2 = applyAction(s, { type: "counterJoker", seat: 2, cardId: cJoker.id, at: 2000 });
    s = unwrap(r2);
    expect(s.interrupt).toMatchObject({ kind: "joker", chain: [0, 2], deadline: 2000 + sa.timers.jokerMs });
    if (!isViolation(r2)) {
      expect(r2.events).toContainEqual({ type: "JOKER_COUNTERED", bySeat: 2 });
    }
    // d counters c
    const dJoker = s.seats[3].hand.find((x) => x.rank === "JOKER")!;
    s = unwrap(applyAction(s, { type: "counterJoker", seat: 3, cardId: dJoker.id, at: 3000 }));
    expect(s.interrupt).toMatchObject({ kind: "joker", chain: [0, 2, 3] });
    // resolution: victim is chain[len-2] = seat 2
    const events: Parameters<typeof resolveJokerStandoff>[1] = [];
    resolveJokerStandoff(s, events);
    expect(events).toContainEqual({ type: "JOKER_EATEN", victimSeat: 2, count: 2 }); // KC,AC (3 jokers burned)
    expect(s.seats[2].hand.length).toBe(1 + 2); // 9H + eaten 2
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(3);
    expect(s.activeSeat).toBe(3); // victim (seat 2) ate → skipped, play passes to seat 3
  });

  test("the last chain member cannot counter themselves; players without a joker cannot counter", () => {
    const g = standoffState();
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    const own = s.pile[s.pile.length - 1];
    expect(isViolation(applyAction(s, { type: "counterJoker", seat: 0, cardId: own.id, at: 1500 }))).toBe(true);
    expect(isViolation(applyAction(s, { type: "counterJoker", seat: 1, cardId: "whatever", at: 1500 }))).toBe(true);
  });

  test("normal actions are rejected during the standoff", () => {
    const g = standoffState();
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    const k = s.seats[1].hand[0];
    expect(isViolation(applyAction(s, { type: "playCards", seat: 1, cardIds: [k.id] }))).toBe(true);
    expect(isViolation(applyAction(s, { type: "pickUpPile", seat: 1 }))).toBe(true);
  });

  test("a joker answers a nomination and fires its standoff", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("AS"), c("4S")] }),
        seat("b", { hand: [c("JOKER"), c("KD")] }),
        seat("c", { hand: [c("KH")] }),
      ],
    });
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id] }));
    s = unwrap(applyAction(s, { type: "nominate", seat: 0, targetSeat: 1 }));
    const joker = s.seats[1].hand.find((x) => x.rank === "JOKER")!;
    s = unwrap(applyAction(s, { type: "playCards", seat: 1, cardIds: [joker.id], at: 500 }));
    expect(s.mustAnswerNomination).toBe(false);
    expect(s.phase).toBe("jokerStandoff");
    expect(s.interrupt).toMatchObject({ kind: "joker", chain: [1] });
  });

  // Unreachable in a real game (one deck = 2 jokers, played one at a time); kept for a possible
  // many-jokers game mode, where four jokers burning is the wanted rule.
  test("four stacked jokers four-kind-burn instead of a standoff", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER"), c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("JOKER"), c("JOKER"), c("JOKER")],
    });
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id] }));
    expect(s.phase).toBe("turn");
    expect(s.pile).toHaveLength(0);
    expect(s.activeSeat).toBe(0); // burn → go again
  });

  test("Rule 2: throwing a last joker on a non-empty pile — thrower eats, joker burns, stays in", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("KH")] })],
      pile: [c("KC"), c("9D")], // non-empty
    });
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    expect(s.phase).toBe("turn");                 // no standoff opened
    expect(s.seats[0].out).toBe(false);           // did NOT go out
    expect(s.seats[0].hand).toHaveLength(2);      // ate KC,9D
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
    expect(s.activeSeat).toBe(1);                 // turn passed
  });

  test("Rule 3+4: last joker on an empty table — go out, joker burns, next player skipped", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("KH")] })],
      pile: [],
    });
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 });
    const s = unwrap(r);
    expect(s.seats[0].out).toBe(true);
    expect(s.pile).toHaveLength(0);
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
    expect(s.phase).toBe("turn");                 // 2 players still in
    expect(s.activeSeat).toBe(2);                 // b (would-be target) skipped → c
    if (!isViolation(r)) expect(r.events).toContainEqual({ type: "PLAYERS_SKIPPED", count: 1 });
  });
  // (assert the skip via r.events, as above — no separate event accumulator needed)

  test("Rule 5: heads-up — last joker on an empty table wins", () => {
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER")] }), seat("b", { hand: [c("KD"), c("KH")] })],
      pile: [],
    });
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    expect(s.phase).toBe("finished");
    expect(s.finishedOrder[0]).toBe("a");         // a went out first = winner
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
  });

  test("Rule 2 (heads-up): last-card joker on non-empty pile — self-eat, turn passes to b", () => {
    // Rule 2 applies even in heads-up: can't go out by throwing a joker on a non-empty pile.
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("JOKER")] }),
        seat("b", { hand: [c("KD"), c("KH")] }),
      ],
      pile: [c("KC")],
    });
    const joker = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    expect(s.phase).toBe("turn");           // Rule 2: no standoff, self-eat
    expect(s.seats[0].out).toBe(false);
    expect(s.seats[0].hand).toHaveLength(1); // ate KC (joker burned)
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(1);
    expect(s.activeSeat).toBe(1);           // turn passed to b
  });

  test("countering with your last joker makes you go out; jokers burn; reflect-victim eats the rest", () => {
    const g = makeState({
      config: sa,
      seats: [
        seat("a", { hand: [c("JOKER"), c("4S")] }), // thrower keeps a card
        seat("b", { hand: [c("KD"), c("KH")] }),
        seat("c", { hand: [c("JOKER")] }),          // counters with its LAST card
        seat("d", { hand: [c("9H")] }),
      ],
      pile: [c("KC"), c("AC")],
    });
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    const cJoker = s.seats[2].hand.find((x) => x.rank === "JOKER")!;
    s = unwrap(applyAction(s, { type: "counterJoker", seat: 2, cardId: cJoker.id, at: 2000 }));
    const events: Parameters<typeof resolveJokerStandoff>[1] = [];
    resolveJokerStandoff(s, events); // chain [0,2] → reflect-victim = chain[len-2] = seat 0
    expect(s.seats[2].out).toBe(true); // c went out by countering with its last card
    expect(events.some((e) => e.type === "PLAYER_OUT" && (e as { seat: number }).seat === 2)).toBe(true);
    expect(s.burned.filter((x) => x.rank === "JOKER")).toHaveLength(2); // a's + c's jokers burned
    expect(events).toContainEqual({ type: "JOKER_EATEN", victimSeat: 0, count: 2 }); // a eats KC,AC
  });
});
