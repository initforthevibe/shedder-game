import { describe, expect, test } from "vitest";
import { basicConfig, southAfricanConfig, isViolation } from "../types";

describe("rule presets", () => {
  test("Standard (basic): 2 reset, 5 mirror, 7 under, 10 burn; four-of-a-kind steal; no jokers", () => {
    const cfg = basicConfig(1);
    expect(cfg.deckCount).toBe(1);
    expect(cfg.powers).toEqual({ reset: "2", mirror: "5", under: "7", burn: "10" });
    expect(cfg.jokers).toBe(0);
    expect(cfg.cards).toEqual({ fourKindSteal: true, counterEight: false });
    expect(cfg.prison).toEqual({
      slap: false, reverseOnDoubles: false, shaming: false, losersTax: false, noSafetyNet: false, tenOnLow: false, tableLock: false,
    });
  });

  test("presets carry timer defaults with all timers disabled", () => {
    const cfg = basicConfig(1);
    expect(cfg.timers).toEqual({
      swapMs: 0, turnMs: 0, slapMs: 3000, jokerMs: 5000, nominationMs: 0, stealMs: 3000, taxMs: 120000,
    });
    expect(southAfricanConfig(1).timers).toEqual(cfg.timers);
  });

  test("Advanced (south african) adds 8 skip, Q reverse, A nominate, two jokers per deck, counter-eight", () => {
    const cfg = southAfricanConfig(2);
    expect(cfg.deckCount).toBe(2);
    expect(cfg.powers).toEqual({ reset: "2", mirror: "5", under: "7", burn: "10", skip: "8", reverse: "Q", nominate: "A" });
    expect(cfg.jokers).toBe(4);
    expect(cfg.cards).toEqual({ fourKindSteal: true, counterEight: true });
    expect(cfg.prison).toEqual({
      slap: false, reverseOnDoubles: false, shaming: false, losersTax: false, noSafetyNet: false, tenOnLow: false, tableLock: false,
    });
  });
});

describe("isViolation", () => {
  test("discriminates violations from results", () => {
    expect(isViolation({ error: "nope" })).toBe(true);
    expect(isViolation({ state: {} as never, events: [] })).toBe(false);
  });
});
