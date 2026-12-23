import { describe, expect, test } from "vitest";
import { STARS } from "../difficulty";
import { LEVELS, levelById } from "../levels";
import { isSoftLevel, levelPassed } from "../pass";

const SOFT = { boss: undefined };
const BOSS = { boss: "Glitter" };

// Four players: you first, second, third, last.
const FOUR = {
  first: ["you", "bot-1", "bot-2", "bot-3"],
  second: ["bot-1", "you", "bot-2", "bot-3"],
  third: ["bot-1", "bot-2", "you", "bot-3"],
  last: ["bot-1", "bot-2", "bot-3", "you"],
};
// Three players.
const THREE = { first: ["you", "bot-1", "bot-2"], second: ["bot-1", "you", "bot-2"], last: ["bot-1", "bot-2", "you"] };
// Two players (a duel): not last is a win.
const TWO = { first: ["you", "bot-1"], last: ["bot-1", "you"] };

describe("isSoftLevel", () => {
  test("only a level without a boss, and only at star 1", () => {
    expect(isSoftLevel(SOFT, 1)).toBe(true);
    expect(isSoftLevel(SOFT, 2)).toBe(false);
    expect(isSoftLevel(SOFT, 3)).toBe(false);
    for (const star of STARS) expect(isSoftLevel(BOSS, star)).toBe(false);
  });

  test("the real road: levels 1, 2, 3, 4 and 7 are soft at star 1, the boss levels never", () => {
    expect(LEVELS.filter((l) => isSoftLevel(l, 1)).map((l) => l.id)).toEqual([1, 2, 3, 4, 7]);
    expect(LEVELS.filter((l) => isSoftLevel(l, 2) || isSoftLevel(l, 3))).toEqual([]);
  });
});

describe("levelPassed, four players", () => {
  test("a soft level at star 1: anything but last passes", () => {
    expect(levelPassed(SOFT, 1, FOUR.first)).toBe(true);
    expect(levelPassed(SOFT, 1, FOUR.second)).toBe(true);
    expect(levelPassed(SOFT, 1, FOUR.third)).toBe(true);
    expect(levelPassed(SOFT, 1, FOUR.last)).toBe(false);
  });

  test("stars 2 and 3 need a win, also on a soft level", () => {
    for (const star of [2, 3] as const) {
      expect(levelPassed(SOFT, star, FOUR.first)).toBe(true);
      expect(levelPassed(SOFT, star, FOUR.second)).toBe(false);
      expect(levelPassed(SOFT, star, FOUR.third)).toBe(false);
      expect(levelPassed(SOFT, star, FOUR.last)).toBe(false);
    }
  });

  test("a boss level needs a win at every star", () => {
    for (const star of STARS) {
      expect(levelPassed(BOSS, star, FOUR.first)).toBe(true);
      expect(levelPassed(BOSS, star, FOUR.second)).toBe(false);
      expect(levelPassed(BOSS, star, FOUR.third)).toBe(false);
      expect(levelPassed(BOSS, star, FOUR.last)).toBe(false);
    }
  });

  test("the real levels: level 1 passes in 2nd place, level 5 (Glitter) does not", () => {
    expect(levelPassed(levelById(1)!, 1, FOUR.second)).toBe(true);
    expect(levelPassed(levelById(5)!, 1, FOUR.second)).toBe(false);
  });
});

describe("levelPassed, smaller tables", () => {
  test("three players: second passes a soft star 1, last does not", () => {
    expect(levelPassed(SOFT, 1, THREE.first)).toBe(true);
    expect(levelPassed(SOFT, 1, THREE.second)).toBe(true);
    expect(levelPassed(SOFT, 1, THREE.last)).toBe(false);
    expect(levelPassed(BOSS, 1, THREE.second)).toBe(false);
  });

  test("two players: not last is a win, the same for soft and boss levels at every star", () => {
    for (const level of [SOFT, BOSS]) {
      for (const star of STARS) {
        expect(levelPassed(level, star, TWO.first)).toBe(true);
        expect(levelPassed(level, star, TWO.last)).toBe(false);
      }
    }
  });
});

describe("levelPassed, edge cases", () => {
  test("not in the order, or an empty order, never passes", () => {
    expect(levelPassed(SOFT, 1, [])).toBe(false);
    expect(levelPassed(SOFT, 1, ["bot-1", "bot-2", "bot-3", "bot-4"])).toBe(false);
  });

  test("another seat id and an explicit player count", () => {
    expect(levelPassed(SOFT, 1, ["a", "me", "b", "c"], "me")).toBe(true);
    // A partial order (the game is not over): second of four is not last.
    expect(levelPassed(SOFT, 1, ["bot-1", "you"], "you", 4)).toBe(true);
    // ...but with the default count it would be last of two.
    expect(levelPassed(SOFT, 1, ["bot-1", "you"])).toBe(false);
  });
});
