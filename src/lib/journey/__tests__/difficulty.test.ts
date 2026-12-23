import { describe, expect, test } from "vitest";
import { CEILING, DIFFICULTY_KEYS, ZERO_DIFFICULTY, difficultyFor, hardness, STARS } from "../difficulty";
import { LEVEL_COUNT } from "../levels";

const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1);

describe("bot difficulty", () => {
  test("level 1 at star 1 is today's practice bots: every dial 0", () => {
    expect(difficultyFor(1, 1)).toEqual(ZERO_DIFFICULTY);
  });

  test("every dial stays within 0 to 1 and has exactly the five dials", () => {
    for (const l of levels) {
      for (const s of STARS) {
        const d = difficultyFor(l, s);
        expect(Object.keys(d).sort()).toEqual([...DIFFICULTY_KEYS].sort());
        for (const k of DIFFICULTY_KEYS) {
          expect(d[k]).toBeGreaterThanOrEqual(0);
          expect(d[k]).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test("a higher level never lowers a dial (same star)", () => {
    for (const s of STARS) {
      for (const l of levels.slice(1)) {
        for (const k of DIFFICULTY_KEYS) expect(difficultyFor(l, s)[k]).toBeGreaterThanOrEqual(difficultyFor(l - 1, s)[k]);
      }
    }
  });

  test("a higher star never lowers a dial (same level), and the whole level climb is easier than one star", () => {
    for (const l of levels) {
      for (const k of DIFFICULTY_KEYS) {
        expect(difficultyFor(l, 2)[k]).toBeGreaterThanOrEqual(difficultyFor(l, 1)[k]);
        expect(difficultyFor(l, 3)[k]).toBeGreaterThanOrEqual(difficultyFor(l, 2)[k]);
      }
      expect(hardness(l, 2)).toBeGreaterThan(hardness(LEVEL_COUNT, 1));
      expect(hardness(l, 3)).toBeGreaterThan(hardness(LEVEL_COUNT, 2));
    }
  });

  test("the hardest point sits at the ceilings", () => {
    expect(difficultyFor(LEVEL_COUNT, 3)).toEqual(CEILING);
  });

  test("something rises from the start: the last level at star 1 is harder than level 1 star 1", () => {
    expect(difficultyFor(LEVEL_COUNT, 1).avoidFeeding).toBeGreaterThan(0);
  });

  test("levels and stars out of range clamp instead of throwing", () => {
    expect(difficultyFor(0, 1)).toEqual(difficultyFor(1, 1));
    expect(difficultyFor(99, 3)).toEqual(difficultyFor(LEVEL_COUNT, 3));
  });
});
