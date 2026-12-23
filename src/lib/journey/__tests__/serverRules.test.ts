import { describe, expect, test } from "vitest";
import {
  BURST_WINDOW_MS,
  MAX_BURST,
  MAX_PUSHED_KEYS,
  applyPush,
  burstBudget,
  parsePush,
  starsOf,
  type StoredProgress,
} from "../serverRules";

const NOW = Date.parse("2026-11-19T12:00:00Z");
const OLD = NOW - 24 * 3600 * 1000;
const stored = (stars: Record<number, number>, at = OLD): StoredProgress =>
  Object.fromEntries(Object.entries(stars).map(([l, s]) => [l, { star: s as 0 | 1 | 2 | 3, updatedAt: at }]));

describe("parsePush", () => {
  test("a good body becomes level to star numbers", () => {
    expect(parsePush({ progress: { "1": 2, "2": 1 } })).toEqual({ 1: 2, 2: 1 });
    expect(parsePush({ progress: {} })).toEqual({});
  });
  test("a body that is not the right shape is null (the route answers 400)", () => {
    for (const bad of [null, undefined, 3, "x", [], { progress: null }, { progress: [] }, { progress: "1" }, {}, { prog: {} }]) {
      expect(parsePush(bad)).toBeNull();
    }
  });
  test("more keys than any honest client sends is malformed", () => {
    const big = Object.fromEntries(Array.from({ length: MAX_PUSHED_KEYS + 1 }, (_, i) => [String(i), 1]));
    expect(parsePush({ progress: big })).toBeNull();
  });
  test("entries out of range are dropped without a word", () => {
    const progress = JSON.parse(
      '{"0":1,"12":1,"1":0,"2":4,"3":1.5,"4":"3","5":-1,"6":null,"x":1,"07":1,"7":3,"__proto__":2,"constructor":1}',
    );
    expect(parsePush({ progress })).toEqual({ 7: 3 });
  });
});

describe("applyPush: the sanity rules", () => {
  test("rule 2: stars only go up, a lower or equal push changes nothing and the stored maximum is kept", () => {
    const s = stored({ 1: 3, 2: 2 });
    const r = applyPush(s, { 1: 1, 2: 2 }, NOW);
    expect(r.accepted).toEqual([]);
    expect(r.merged).toEqual({ 1: 3, 2: 2 });
    // pushing nothing at all keeps everything too
    expect(applyPush(s, {}, NOW).merged).toEqual({ 1: 3, 2: 2 });
  });

  test("a push can raise a star", () => {
    const r = applyPush(stored({ 1: 1 }), { 1: 2 }, NOW);
    expect(r.accepted).toEqual([{ level: 1, star: 2, firstWin: false }]);
    expect(r.merged).toEqual({ 1: 2 });
  });

  test("rule 3: a level needs the one before it beaten", () => {
    expect(applyPush({}, { 3: 1 }, NOW)).toEqual({ accepted: [], merged: {} });
    expect(applyPush(stored({ 1: 1 }), { 3: 1 }, NOW).merged).toEqual({ 1: 1 });
    // ... stored, or accepted earlier in the same push
    expect(applyPush(stored({ 1: 1 }), { 2: 1 }, NOW).merged).toEqual({ 1: 1, 2: 1 });
    expect(applyPush({}, { 1: 1, 2: 1, 3: 1 }, NOW).merged).toEqual({ 1: 1, 2: 1, 3: 1 });
  });

  test("rule 3 also holds in the middle of a push: a gap stops everything after it", () => {
    const r = applyPush({}, { 1: 1, 2: 1, 4: 1, 5: 1 }, NOW);
    expect(r.merged).toEqual({ 1: 1, 2: 1 });
  });

  test("rule 4: star s needs star s-1, so a lift is taken one star at a time", () => {
    const r = applyPush({}, { 1: 3 }, NOW);
    expect(r.merged).toEqual({ 1: 3 });
    expect(r.accepted).toEqual([{ level: 1, star: 3, firstWin: true }]);
  });

  test("rule 1: integers in range only", () => {
    const r = applyPush({}, { 1: 1.5, 2: 0, 11: 1, 0: 1 } as Record<number, number>, NOW);
    expect(r.merged).toEqual({});
    expect(applyPush({}, { 1: 4 }, NOW).merged).toEqual({});
    expect(applyPush({}, { 1: NaN }, NOW).merged).toEqual({});
  });

  test("it never reports what it refused: the answer is the merged map", () => {
    const s = stored({ 1: 2 });
    const r = applyPush(s, { 1: 1, 2: 1, 5: 3 }, NOW);
    expect(r.merged).toEqual({ 1: 2, 2: 1 });
    expect(r.accepted.map((a) => a.level)).toEqual([2]);
  });

  test("the input is not changed", () => {
    const s = stored({ 1: 1 });
    const snapshot = structuredClone(s);
    applyPush(s, { 1: 3, 2: 1 }, NOW);
    expect(s).toEqual(snapshot);
  });
});

describe("rule 5: the burst limit", () => {
  const fresh = (n: number): StoredProgress =>
    stored(Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])), NOW - 5_000);

  test("a first sync, or a push after a quiet minute, is a catch-up: any number of stars", () => {
    expect(burstBudget({}, NOW)).toBe(Infinity);
    expect(burstBudget(stored({ 1: 3 }, NOW - BURST_WINDOW_MS), NOW)).toBe(Infinity);
    const all = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, 3]));
    expect(Object.values(applyPush({}, all, NOW).merged)).toHaveLength(11);
    expect(applyPush({}, all, NOW).accepted.reduce((n, a) => n + a.star, 0)).toBe(33);
  });

  test("rows written in the last minute shrink the budget", () => {
    expect(burstBudget(fresh(1), NOW)).toBe(MAX_BURST - 1);
    expect(burstBudget(fresh(4), NOW)).toBe(MAX_BURST - 4);
    expect(burstBudget(fresh(10), NOW)).toBe(0);
  });

  test("more than the budget in one window is cut off, in level order, partway through a level too", () => {
    const s = fresh(4); // levels 1 to 4 at one star, written seconds ago: budget 6
    const r = applyPush(s, { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 }, NOW);
    // 2 + 2 + 2 stars use the budget of 6 on levels 1 to 3; the rest is skipped silently
    expect(r.merged).toEqual({ 1: 3, 2: 3, 3: 3, 4: 1 });
    expect(r.accepted.reduce((n, a) => n + (a.star - (starsOf(s)[a.level] ?? 0)), 0)).toBe(6);
  });

  test("with the budget spent nothing more is accepted, and the stored map is still returned", () => {
    const r = applyPush(fresh(10), { 1: 3, 2: 3 }, NOW);
    expect(r.accepted).toEqual([]);
    expect(r.merged).toEqual(starsOf(fresh(10)));
  });

  test("a row stamped in the future (clock skew) counts as recent", () => {
    expect(burstBudget(stored({ 1: 1 }, NOW + 5_000), NOW)).toBe(MAX_BURST - 1);
  });

  test("exactly one window later the same push goes through", () => {
    const s = stored({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1 }, NOW - BURST_WINDOW_MS);
    expect(applyPush(s, { 1: 3 }, NOW).merged[1]).toBe(3);
  });
});
