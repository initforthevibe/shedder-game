import { describe, expect, test } from "vitest";
import { advancedConfig, standardConfig } from "@/engine";
import { DIFFICULTY_KEYS, ZERO_DIFFICULTY, type BotDifficulty } from "@/lib/game/botDifficulty";
import { difficultyFor, STARS } from "../difficulty";
import { LEVELS } from "../levels";
import { hashSeed, seededRandom } from "../rand";
import { playGame } from "../simulate";
import { ruleSetFor } from "../tiers";

/**
 * Property: whatever the dials, a bot only ever proposes a legal move. The headless driver applies
 * every bot move through the engine and counts the ones it refuses (`botViolations`).
 */
describe("bots never play an illegal move at any dial setting", () => {
  const MAX: BotDifficulty = { focusOnHuman: 1, jokerCounterRate: 1, reverseToFeed: 1, holdJokers: 1, avoidFeeding: 1, swapWell: 1, spendBigPile: 1, forcePickUp: 1, luckyFlip: 1, holdPowers: 1 };
  const only = (key: (typeof DIFFICULTY_KEYS)[number]): BotDifficulty => ({ ...ZERO_DIFFICULTY, [key]: 1 });
  const without = (key: (typeof DIFFICULTY_KEYS)[number]): BotDifficulty => ({ ...MAX, [key]: 0 });

  const extremes: [string, BotDifficulty][] = [
    ["zero", ZERO_DIFFICULTY],
    ["max", MAX],
    ...DIFFICULTY_KEYS.map((k): [string, BotDifficulty] => [`only ${k}`, only(k)]),
    ...DIFFICULTY_KEYS.map((k): [string, BotDifficulty] => [`all but ${k}`, without(k)]),
  ];

  const rulesets = [
    ["standard", standardConfig(1)],
    ["advanced", advancedConfig(1)],
    ["advanced 6 jokers, table lock, expert", { ...advancedConfig(1), jokers: 6, prison: { ...advancedConfig(1).prison, tableLock: true, noSafetyNet: true } }],
    ["advanced + slap + reverse on doubles", { ...advancedConfig(1), prison: { ...advancedConfig(1).prison, slap: true, reverseOnDoubles: true } }],
  ] as const;

  for (const [rname, base] of rulesets) {
    const config = { ...base, timers: { ...base.timers, jokerMs: 6000, nominationMs: 20000 } };
    for (const [dname, difficulty] of extremes) {
      test(`${rname}, ${dname}`, () => {
        let unfinished = 0;
        for (let i = 0; i < 25; i++) {
          const r = playGame({ config, seed: `legal-${rname}-${dname}-${i}`, difficulty, humanSteals: 0.5, humanSkill: "average", stopAtFirstOut: true });
          expect(r.botViolations).toBe(0);
          if (!r.finished) unfinished++;
        }
        // A rare table where everybody just cycles the same low cards (also with no dials at all) is
        // an old feature of the bots, not an illegal move; it must stay rare.
        expect(unfinished).toBeLessThanOrEqual(3);
      });
    }
  }

  test("random dial settings, 150 games", () => {
    const rand = seededRandom(hashSeed("random-dials"));
    for (let i = 0; i < 150; i++) {
      const d: BotDifficulty = {
        focusOnHuman: rand(),
        jokerCounterRate: rand(),
        reverseToFeed: rand(),
        holdJokers: rand(),
        avoidFeeding: rand(),
        swapWell: rand(),
        spendBigPile: rand(),
        forcePickUp: rand(),
        luckyFlip: rand(),
        holdPowers: rand(),
      };
      const lv = LEVELS[i % LEVELS.length].id;
      const star = STARS[i % 3];
      const r = playGame({ config: ruleSetFor(lv, star)!, seed: `rd-${i}`, difficulty: d, humanSteals: 0.5, stopAtFirstOut: true });
      expect(r.botViolations).toBe(0);
    }
  });

  test("every (level, star) with its own dials", () => {
    for (const lv of LEVELS) {
      for (const star of STARS) {
        for (let i = 0; i < 6; i++) {
          const r = playGame({
            config: ruleSetFor(lv.id, star)!,
            seed: `cell-${lv.id}-${star}-${i}`,
            difficulty: difficultyFor(lv.id, star),
            humanSteals: 0.5,
            humanSkill: "average",
            stopAtFirstOut: true,
          });
          expect(r.botViolations).toBe(0);
        }
      }
    }
  });

  test("full games to the very end (not only to the first finisher) stay legal too", () => {
    const config = { ...advancedConfig(1), timers: { ...advancedConfig(1).timers, jokerMs: 6000, nominationMs: 20000 } };
    for (let i = 0; i < 20; i++) {
      const r = playGame({ config, seed: `full-${i}`, difficulty: MAX, humanSteals: 0.5, maxSteps: 1500 });
      expect(r.botViolations).toBe(0);
    }
  });

  test("the same seed and dials replay the same game (deterministic)", () => {
    const config = ruleSetFor(7, 3)!;
    const a = playGame({ config, seed: "det", difficulty: difficultyFor(7, 3), stopAtFirstOut: true });
    const b = playGame({ config, seed: "det", difficulty: difficultyFor(7, 3), stopAtFirstOut: true });
    expect(a.moves).toEqual(b.moves);
  });
});
