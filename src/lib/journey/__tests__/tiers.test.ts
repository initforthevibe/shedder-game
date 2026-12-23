import { describe, expect, test } from "vitest";
import { customRulesetProblem } from "@/lib/game/config";
import { LEVELS, levelById } from "../levels";
import { STAR3_TWEAK, ruleSetFor } from "../tiers";
import { STARS } from "../difficulty";

const sameKeys = (a: object, b: object) => JSON.stringify(Object.keys(a).sort()) === JSON.stringify(Object.keys(b).sort());

describe("star tiers", () => {
  test("star 1 is the base ruleset", () => {
    // Level 1 plays without Aces (DEV-826): the base plus its removed ranks, at every star.
    for (const l of LEVELS) expect(ruleSetFor(l.id, 1)).toEqual(l.deck ? { ...l.base, removedRanks: l.deck.without } : l.base);
  });

  test("star 2 is the base plus the table lock, nothing else", () => {
    for (const l of LEVELS) {
      const r = ruleSetFor(l.id, 2)!;
      expect(r.prison.tableLock).toBe(true);
      expect(r.prison.noSafetyNet).toBe(false);
      expect(r).toEqual({ ...l.base, ...(l.deck ? { removedRanks: l.deck.without } : {}), prison: { ...l.base.prison, tableLock: true } });
    }
  });

  test("a boss level's star 3 is its star 2 plus Expert: no power changes (DEV-1165)", () => {
    const bosses = LEVELS.filter((l) => l.boss);
    expect(bosses.length).toBeGreaterThan(0);
    for (const l of bosses) {
      const two = ruleSetFor(l.id, 2)!;
      const three = ruleSetFor(l.id, 3)!;
      expect(three.powers).toEqual(two.powers);
      expect(three.jokers).toBe(two.jokers);
      expect(three.cards).toEqual(two.cards);
      expect(three).toEqual({ ...two, prison: { ...two.prison, noSafetyNet: true } });
    }
  });

  test("a road level's star 3 is expert + table lock + exactly one power changed", () => {
    for (const l of LEVELS.filter((x) => !x.boss)) {
      const r = ruleSetFor(l.id, 3)!;
      expect(r.prison.noSafetyNet).toBe(true);
      expect(r.prison.tableLock).toBe(true);
      expect(r.jokers).toBe(l.base.jokers);
      expect(r.cards).toEqual(l.base.cards);
      const before = l.base.powers!;
      const after = r.powers!;
      const added = Object.keys(after).filter((k) => !(k in before));
      const removed = Object.keys(before).filter((k) => !(k in after));
      expect(added.length + removed.length).toBe(1);
      // an existing power never moves to another rank
      for (const k of Object.keys(after)) if (k in before) expect(after[k as keyof typeof after]).toBe(before[k as keyof typeof before]);
    }
  });

  test("the star 3 change is the written-down table (road levels)", () => {
    for (const l of LEVELS.filter((x) => !x.boss)) {
      const tweak = STAR3_TWEAK[l.id];
      const r = ruleSetFor(l.id, 3)!;
      if ("give" in tweak) expect(r.powers![tweak.give]).toBeDefined();
      else expect(r.powers![tweak.remove]).toBeUndefined();
    }
  });

  test("every star of every level is a valid ruleset (one power per rank)", () => {
    for (const l of LEVELS) {
      for (const star of STARS) {
        const r = ruleSetFor(l.id, star)!;
        expect(customRulesetProblem({ powers: r.powers, jokers: r.jokers })).toBeNull();
        expect(sameKeys(r.prison, l.base.prison)).toBe(true);
      }
    }
  });

  test("never mutates the level's base", () => {
    const before = JSON.stringify(levelById(4)!.base);
    ruleSetFor(4, 3);
    ruleSetFor(4, 2);
    expect(JSON.stringify(levelById(4)!.base)).toBe(before);
  });

  test("unknown level or star gives null", () => {
    expect(ruleSetFor(0, 1)).toBeNull();
    expect(ruleSetFor(12, 1)).toBeNull();
    expect(ruleSetFor(1, 4 as never)).toBeNull();
  });
});
