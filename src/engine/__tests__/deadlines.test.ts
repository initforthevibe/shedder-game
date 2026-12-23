// src/engine/__tests__/deadlines.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { createGame } from "../game";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

describe("resolveDeadline", () => {
  test("expired slap window resolves; unexpired does not", () => {
    const cfg = southAfricanConfig(1);
    cfg.prison = { ...cfg.prison, slap: true };
    const g = makeState({
      config: cfg,
      seats: [seat("a", { hand: [c("10H"), c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AC")],
    });
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    // not yet expired → state unchanged apart from version
    const r = applyAction(s, { type: "resolveDeadline", at: 1500 });
    s = unwrap(r);
    expect(s.phase).toBe("slapWindow");
    // expired → resolves
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 1000 + cfg.timers.slapMs + 1 }));
    expect(s.phase).toBe("turn");
    expect(s.interrupt).toBeNull();
  });

  test("expired joker standoff resolves via deadline", () => {
    const sa = southAfricanConfig(2);
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("JOKER"), c("4S")] }), seat("b", { hand: [c("KD")] })],
      pile: [c("AC")],
    });
    const joker = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 1000 + sa.timers.jokerMs + 1 }));
    expect(s.phase).toBe("turn");
    expect(s.seats[1].hand.length).toBe(1 + 1); // KD + AC (JOKER burned)
  });

  test("expired nomination auto-targets the next active player", () => {
    const sa = southAfricanConfig(2);
    sa.timers = { ...sa.timers, nominationMs: 4000 };
    const g = makeState({
      config: sa,
      seats: [seat("a", { hand: [c("AS"), c("4S")] }), seat("b", { hand: [c("2D")] }), seat("c", { hand: [c("KH")] })],
    });
    const ace = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ace.id], at: 1000 }));
    expect(s.phase).toBe("aceNomination");
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 6000 }));
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(1);
    expect(s.mustAnswerNomination).toBe(true);
  });

  test("turn timer: expiry auto-picks-up; empty pile skips instead", () => {
    const cfg = southAfricanConfig(1);
    cfg.timers = { ...cfg.timers, turnMs: 10_000 };
    const g = makeState({
      config: cfg,
      seats: [seat("a", { hand: [c("9H"), c("4S")] }), seat("b", { hand: [c("KD")] }), seat("c", { hand: [c("6S")] })],
      pile: [c("4C")],
    });
    const nine = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [nine.id], at: 1000 }));
    expect(s.turnDeadline).toBe(11_000);
    expect(s.activeSeat).toBe(1);
    // b times out with a non-empty pile → eats it
    const r = applyAction(s, { type: "resolveDeadline", at: 12_000 });
    s = unwrap(r);
    expect(s.seats[1].hand.length).toBeGreaterThan(1);
    expect(s.activeSeat).toBe(2);
    if (!isViolation(r)) {
      expect(r.events).toContainEqual({ type: "TURN_TIMED_OUT", seat: 1 });
    }
    // c times out on the now-empty pile → just skipped
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 30_000 }));
    expect(s.activeSeat).toBe(0);
    expect(s.seats[2].hand).toHaveLength(1);
  });

  test("swap deadline: resolveDeadline locks all seats when swapMs is configured", () => {
    const cfg = southAfricanConfig(1);
    cfg.timers = { ...cfg.timers, swapMs: 60_000 };
    let g = createGame({ seed: "dl", playerIds: ["a", "b", "c"], config: cfg });
    g = unwrap(applyAction(g, { type: "lockSwap", seat: 0 }));
    g = unwrap(applyAction(g, { type: "resolveDeadline", at: 999_999 }));
    expect(g.phase).toBe("turn");
    expect(g.seats.every((s) => s.lockedSwap)).toBe(true);
  });

  test("idempotent: nothing expired is a no-op success", () => {
    const g = makeState({
      seats: [seat("a", { hand: [c("9H")] }), seat("b", { hand: [c("KD")] })],
    });
    const r = applyAction(g, { type: "resolveDeadline", at: 5 });
    expect(isViolation(r)).toBe(false);
    expect(unwrap(r).activeSeat).toBe(0);
  });
});
