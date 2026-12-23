import { describe, expect, test } from "vitest";
import { unlockedRewards, type JourneyProgress } from "../progress";
import { ALL_REWARD_IDS, parseSeen, REWARD_INFO, rewardsToReveal, serializeSeen } from "../rewards";

const upTo = (level: number, star: 1 | 2 | 3): JourneyProgress => {
  const p: JourneyProgress = {};
  for (let l = 1; l <= level; l++) p[l] = star;
  return p;
};

describe("reward info", () => {
  test("every reward id has a name, a line and an image path", () => {
    expect(ALL_REWARD_IDS).toHaveLength(10);
    for (const id of ALL_REWARD_IDS) {
      const info = REWARD_INFO[id];
      expect(info.id).toBe(id);
      expect(info.name.length).toBeGreaterThan(0);
      expect(info.image).toMatch(/^\/(badges|avatars)\/[A-Za-z0-9]+\.webp$/);
    }
  });
  test("no reward copy claims the character is a profile picture", () => {
    for (const id of ALL_REWARD_IDS) expect(REWARD_INFO[id].line.toLowerCase()).not.toContain("profile");
  });
});

describe("seen rewards", () => {
  test("round trips and drops unknown ids", () => {
    const seen = parseSeen(serializeSeen(new Set(["journey-first-steps", "legendary-card-shark", "made-up"])));
    expect([...seen].sort()).toEqual(["journey-first-steps", "legendary-card-shark"]);
  });
  test("never throws on garbage", () => {
    for (const raw of [null, undefined, "", "{", "42", "null", '{"seen":5}', [1, 2], { seen: [null, {}] }, '"x"']) {
      expect(parseSeen(raw).size).toBe(0);
    }
  });
  test("accepts a bare array", () => {
    expect(parseSeen('["journey-halfway-there"]').has("journey-halfway-there")).toBe(true);
  });
});

describe("rewardsToReveal", () => {
  test("a first win at level 1 reveals First steps", () => {
    expect(rewardsToReveal({}, { 1: 1 }, new Set())).toEqual(["journey-first-steps"]);
  });
  test("beating level 8 reveals the Card Shark and nothing else new", () => {
    expect(rewardsToReveal(upTo(7, 1), upTo(8, 1), new Set())).toEqual(["legendary-card-shark"]);
  });
  test("a reward already shown on this device is not shown again", () => {
    expect(rewardsToReveal({}, { 1: 1 }, new Set(["journey-first-steps"]))).toEqual([]);
  });
  test("a reward the progress already had is not new", () => {
    expect(rewardsToReveal({ 1: 1 }, { 1: 1, 2: 1 }, new Set())).toEqual([]);
  });
  test("the first star-2 win reveals Hard mode, the first star-3 win Perfectionist", () => {
    expect(rewardsToReveal({ 1: 1 }, { 1: 2 }, new Set(["journey-first-steps"]))).toEqual(["journey-hard-mode"]);
    expect(rewardsToReveal({ 1: 2 }, { 1: 3 }, new Set())).toEqual(["journey-perfectionist"]);
  });
  test("the last star on a regular table reveals Gold standard and the Golden Goose", () => {
    const before = upTo(11, 3);
    before[7] = 2;
    expect(rewardsToReveal(before, upTo(11, 3), new Set())).toEqual(["journey-gold-standard", "mythic-golden-goose"]);
  });
  test("is a subset of what the progress has unlocked", () => {
    const after = upTo(11, 3);
    for (const id of rewardsToReveal({}, after, new Set())) expect(unlockedRewards(after)).toContain(id);
  });
});
