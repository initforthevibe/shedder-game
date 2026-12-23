import { describe, expect, test } from "vitest";
import {
  JOURNEY_STORAGE_KEY,
  MAX_STARS,
  isUnlocked,
  parseProgress,
  recordWin,
  serializeProgress,
  totalStars,
  unlockedRewards,
  type JourneyProgress,
} from "../progress";

const upTo = (level: number, star: 1 | 2 | 3): JourneyProgress => {
  const p: JourneyProgress = {};
  for (let l = 1; l <= level; l++) p[l] = star;
  return p;
};
const all3 = upTo(11, 3);

describe("unlocking", () => {
  test("level 1 is always open, level n opens after level n-1 has a star", () => {
    expect(isUnlocked(1, {})).toBe(true);
    expect(isUnlocked(2, {})).toBe(false);
    expect(isUnlocked(2, { 1: 1 })).toBe(true);
    expect(isUnlocked(3, { 1: 1 })).toBe(false);
    expect(isUnlocked(3, { 1: 3, 2: 1 })).toBe(true);
    expect(isUnlocked(11, upTo(10, 1))).toBe(true);
  });

  test("no level outside 1 to 11 is open", () => {
    expect(isUnlocked(0, all3)).toBe(false);
    expect(isUnlocked(12, all3)).toBe(false);
    expect(isUnlocked(1.5, all3)).toBe(false);
  });
});

describe("recording a win", () => {
  test("a first win at star 1 opens the next level", () => {
    const p = recordWin({}, 1, 1);
    expect(p).toEqual({ 1: 1 });
    expect(isUnlocked(2, p)).toBe(true);
  });

  test("a single game can earn any rating and best scores only go up", () => {
    let p = recordWin({}, 1, 1);
    expect(recordWin({}, 1, 3)).toEqual({ 1: 3 });
    expect(recordWin(p, 1, 3)).toEqual({ 1: 3 });
    p = recordWin(p, 1, 2);
    expect(p[1]).toBe(2);
    expect(recordWin(p, 1, 1)).toBe(p); // never down
    expect(recordWin(p, 1, 2)).toBe(p); // same star: nothing changes
    p = recordWin(p, 1, 3);
    expect(p[1]).toBe(3);
  });

  test("a locked level cannot be won, a star outside 1 to 3 is ignored", () => {
    const p = { 1: 1 } as JourneyProgress;
    expect(recordWin(p, 3, 1)).toBe(p);
    expect(recordWin(p, 2, 0)).toBe(p);
    expect(recordWin(p, 2, 4)).toBe(p);
    expect(recordWin(p, 2, 1.5)).toBe(p);
    expect(recordWin(p, 99, 1)).toBe(p);
  });

  test("never mutates the map it was given", () => {
    const p: JourneyProgress = Object.freeze({ 1: 1 }) as JourneyProgress;
    expect(() => recordWin(p, 2, 1)).not.toThrow();
    expect(p).toEqual({ 1: 1 });
  });

  test("totalStars", () => {
    expect(totalStars({})).toBe(0);
    expect(totalStars({ 1: 3, 2: 2, 3: 1 })).toBe(6);
    expect(totalStars(all3)).toBe(MAX_STARS);
    expect(MAX_STARS).toBe(15);
    expect(totalStars({ 5: 3, 6: 2, 11: 1 })).toBe(0);
    expect(totalStars(upTo(11, 1))).toBe(5);
  });
});

describe("rewards", () => {
  test("nothing before the first win", () => {
    expect(unlockedRewards({})).toEqual([]);
  });

  test("First steps at level 1, Halfway there at 5, Road's end at 11", () => {
    expect(unlockedRewards({ 1: 1 })).toEqual(["journey-first-steps"]);
    expect(unlockedRewards(upTo(5, 1))).toEqual(["journey-first-steps", "journey-halfway-there"]);
    expect(unlockedRewards(upTo(10, 1))).not.toContain("journey-roads-end");
    expect(unlockedRewards(upTo(11, 1))).toContain("journey-roads-end");
  });

  test("legendary characters at levels 8, 9, 11, at any star", () => {
    expect(unlockedRewards(upTo(7, 3))).not.toContain("legendary-card-shark");
    expect(unlockedRewards(upTo(8, 1))).toContain("legendary-card-shark");
    expect(unlockedRewards(upTo(8, 1))).not.toContain("legendary-the-reaper");
    expect(unlockedRewards(upTo(9, 1))).toContain("legendary-the-reaper");
    expect(unlockedRewards(upTo(10, 1))).not.toContain("legendary-lord-shithead");
    const last = unlockedRewards(upTo(11, 1));
    expect(last).toContain("legendary-lord-shithead");
    expect(last).not.toContain("mythic-golden-goose");
  });

  test("Hard mode at the first star 2, Perfectionist at the first star 3", () => {
    expect(unlockedRewards({ 1: 1 })).not.toContain("journey-hard-mode");
    expect(unlockedRewards({ 1: 2 })).toContain("journey-hard-mode");
    expect(unlockedRewards({ 1: 2 })).not.toContain("journey-perfectionist");
    expect(unlockedRewards({ 1: 3 })).toContain("journey-perfectionist");
    expect(unlockedRewards({ 1: 3 })).toContain("journey-hard-mode");
  });

  test("Gold standard and the mythic Golden Goose need all 15 stars and all six boss clears", () => {
    const nine = upTo(11, 3);
    nine[4] = 2;
    const r9 = unlockedRewards(nine);
    expect(r9).not.toContain("journey-gold-standard");
    expect(r9).not.toContain("mythic-golden-goose");
    const complete: JourneyProgress = { ...upTo(11, 1), 1: 3, 2: 3, 3: 3, 4: 3, 7: 3 };
    expect(totalStars(complete)).toBe(15);
    for (let level = 1; level <= 11; level++) {
      const missing: JourneyProgress = { ...complete, [level]: 0 };
      expect(unlockedRewards(missing)).not.toContain("mythic-golden-goose");
      expect(unlockedRewards(missing)).not.toContain("journey-gold-standard");
    }
    expect(unlockedRewards(complete)).toEqual(unlockedRewards(all3));
    const r = unlockedRewards(complete);
    expect(r).toContain("journey-gold-standard");
    expect(r).toContain("mythic-golden-goose");
    expect(r).toHaveLength(10);
    expect(new Set(r).size).toBe(10);
  });
});

describe("storage", () => {
  test("round trip", () => {
    const p: JourneyProgress = { 1: 3, 2: 2, 3: 1 };
    expect(parseProgress(serializeProgress(p))).toEqual(p);
    expect(parseProgress(serializeProgress({}))).toEqual({});
    expect(parseProgress(serializeProgress(all3))).toEqual(all3);
  });

  test("the storage key", () => {
    expect(JOURNEY_STORAGE_KEY).toBe("shithead.journey");
  });

  test("never throws on garbage and gives an empty map", () => {
    for (const raw of [null, undefined, "", "not json", "{", "[]", "[1,2]", "42", "true", 7, true, [], [1], () => 1, Symbol("x")]) {
      expect(() => parseProgress(raw)).not.toThrow();
      expect(parseProgress(raw)).toEqual({});
    }
  });

  test("accepts the parsed object and a bare map", () => {
    expect(parseProgress({ v: 1, stars: { "1": 2 } })).toEqual({ 1: 2 });
    expect(parseProgress({ "1": 1, "2": 3 })).toEqual({ 1: 1, 2: 3 });
    expect(parseProgress('{"1":1}')).toEqual({ 1: 1 });
  });

  test("drops garbage entries: bad keys, bad stars, levels out of range", () => {
    expect(parseProgress({ "1": 5 })).toEqual({});
    expect(parseProgress({ "1": "3" })).toEqual({});
    expect(parseProgress({ "1": 1.5 })).toEqual({});
    expect(parseProgress({ "1": -1 })).toEqual({});
    expect(parseProgress({ "1": null })).toEqual({});
    expect(parseProgress({ "1": 1, "11": 1, "0": 1, x: 3, "2.5": 1 })).toEqual({ 1: 1 });
    expect(parseProgress({ __proto__: { "1": 3 } })).toEqual({});
  });

  test("a level whose previous level is not beaten is dropped, and so is everything after it", () => {
    expect(parseProgress({ "1": 1, "3": 3, "4": 3 })).toEqual({ 1: 1 });
    expect(parseProgress({ "2": 3 })).toEqual({});
    expect(parseProgress({ "1": 0, "2": 3 })).toEqual({});
    expect(parseProgress({ "1": 1, "2": 1, "3": 9, "4": 3 })).toEqual({ 1: 1, 2: 1 });
  });

  test("serialize writes only beaten levels, in order", () => {
    expect(serializeProgress({ 2: 1, 1: 3 })).toBe('{"v":1,"stars":{"1":3,"2":1}}');
  });
});
