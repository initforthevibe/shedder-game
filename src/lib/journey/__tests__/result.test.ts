import type { JourneyProgress } from "../progress";
import { describe, expect, test } from "vitest";
import { journeyResult, placeOf, youWon } from "../result";

const WIN = ["you", "bot-1", "bot-2", "bot-3"];
const LOSE = ["bot-2", "bot-1", "you", "bot-3"];
const SHITHEAD = ["bot-2", "bot-1", "bot-3", "you"];

describe("who won", () => {
  test("only finishing first is a win", () => {
    expect(youWon(WIN)).toBe(true);
    expect(youWon(LOSE)).toBe(false);
    expect(youWon([])).toBe(false);
    expect(placeOf(LOSE)).toBe(3);
    expect(placeOf(["bot-1"])).toBe(0);
  });
});

describe("journeyResult", () => {
  test("a clean first win immediately earns three stars and opens the next level", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!;
    expect(r.won).toBe(true);
    expect(r.outro?.text).toBeTruthy();
    expect(r.lostLine).toBeNull();
    expect(r.bestStar).toBe(3);
    expect(r.improved).toBe(true);
    expect(r.nextLevel).toBe(2);
    expect(r.canRetry).toBe(false);
    expect(r.rewards).toEqual(["journey-first-steps", "journey-hard-mode", "journey-perfectionist"]);
  });

  test("a three-star win has no retry prompt; a replay that does not raise the best is not an improvement", () => {
    const a = journeyResult({ level: 1, star: 3, finishedOrder: WIN, before: { 1: 2 }, seen: new Set() })!;
    expect(a.canRetry).toBe(false);
    expect(a.bestStar).toBe(3);
    const b = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: { 1: 3 }, seen: new Set() })!;
    expect(b.improved).toBe(false);
    expect(b.bestStar).toBe(3);
    expect(b.rewards).toEqual([]);
  });

  test("a loss: a kind line, offer a retry, no next level, no rewards, progress untouched", () => {
    for (const order of [SHITHEAD, []]) {
      const r = journeyResult({ level: 2, star: 2, finishedOrder: order, before: { 1: 3, 2: 1 }, seen: new Set() })!;
      expect(r.won).toBe(false);
      expect(r.outro).toBeNull();
      expect(r.lostLine).toBeTruthy();
      expect(r.canRetry).toBe(true);
      expect(r.nextLevel).toBeNull();
      expect(r.rewards).toEqual([]);
      expect(r.bestStar).toBe(1);
      expect(r.improved).toBe(false);
    }
  });

  test("no profanity in the lost and passed lines", () => {
    const bad = /shit|fuck|damn|ass\b/i;
    for (const star of [1, 2] as const) {
      for (const order of [["bot-1", "you", "bot-2", "bot-3"], LOSE, SHITHEAD, []]) {
        const r = journeyResult({ level: 1, star, finishedOrder: order, before: { 1: 1 }, seen: new Set() })!;
        const line = r.lostLine ?? r.passedLine;
        expect(line).toBeTruthy();
        expect(line).not.toMatch(bad);
      }
    }
  });

  test("the last level ends the road: no next level, roadsEnd, the throne reward", () => {
    const before = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 1])) as Record<number, 1>;
    const r = journeyResult({ level: 11, star: 1, finishedOrder: WIN, before, seen: new Set() })!;
    expect(r.roadsEnd).toBe(true);
    expect(r.nextLevel).toBeNull();
    expect(r.rewards).toContain("legendary-lord-shithead");
    expect(r.rewards).toContain("journey-roads-end");
  });

  test("a locked level changes nothing and gives no rewards", () => {
    const r = journeyResult({ level: 5, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!;
    expect(r.bestStar).toBe(0);
    expect(r.rewards).toEqual([]);
  });

  test("second place without power-ups earns two stars and opens level 2", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: {}, seen: new Set() })!;
    expect(r.won).toBe(true);
    expect(r.passedOnly).toBe(true);
    expect(r.place).toBe(2);
    expect(r.outro).toBeNull();
    expect(r.passedLine).toBeTruthy();
    expect(r.lostLine).toBeNull();
    expect(r.bestStar).toBe(2);
    expect(r.improved).toBe(true);
    expect(r.nextLevel).toBe(2);
    expect(r.canRetry).toBe(true);
    expect(r.rewards).toEqual(["journey-first-steps", "journey-hard-mode"]);
  });

  test("a soft pass in 3rd place passes too; last on a soft level is still lost", () => {
    const third = journeyResult({ level: 7, star: 1, finishedOrder: LOSE, before: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }, seen: new Set() })!;
    expect(third.won && third.passedOnly).toBe(true);
    expect(third.nextLevel).toBe(8);
    const last = journeyResult({ level: 1, star: 1, finishedOrder: SHITHEAD, before: {}, seen: new Set() })!;
    expect(last.won).toBe(false);
    expect(last.passedOnly).toBe(false);
    expect(last.lostLine).toBeTruthy();
    expect(last.bestStar).toBe(0);
  });

  test("bosses require a win, legacy regular difficulties use placement", () => {
    const boss = journeyResult({ level: 5, star: 1, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: { 1: 1, 2: 1, 3: 1, 4: 1 }, seen: new Set() })!;
    expect(boss.won).toBe(false);
    expect(boss.passedOnly).toBe(false);
    const star2 = journeyResult({ level: 1, star: 2, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: { 1: 1 }, seen: new Set() })!;
    expect(star2.won).toBe(true);
    expect(star2.bestStar).toBe(2);
  });

  test("a real win is never passedOnly and has the outro", () => {
    const r = journeyResult({ level: 2, star: 1, finishedOrder: WIN, before: { 1: 1 }, seen: new Set() })!;
    expect(r.passedOnly).toBe(false);
    expect(r.passedLine).toBeNull();
    expect(r.outro).toEqual(r.level.outro);
  });

  test("an unknown level gives null", () => {
    expect(journeyResult({ level: 99, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })).toBeNull();
  });
});

describe("firstPass (DEV-906: the story beat waits on the map)", () => {
  test("only the first pass of a level counts, a win or a soft pass", () => {
    expect(journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!.firstPass).toBe(true);
    expect(journeyResult({ level: 1, star: 1, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: {}, seen: new Set() })!.firstPass).toBe(true);
  });
  test("a harder star on a beaten level, a replay and a loss are not first passes", () => {
    expect(journeyResult({ level: 1, star: 2, finishedOrder: WIN, before: { 1: 1 }, seen: new Set() })!.firstPass).toBe(false);
    expect(journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: { 1: 1 }, seen: new Set() })!.firstPass).toBe(false);
    expect(journeyResult({ level: 1, star: 1, finishedOrder: SHITHEAD, before: {}, seen: new Set() })!.firstPass).toBe(false);
  });
});

describe("boss duels (DEV-1002)", () => {
  test("a lost boss fight says only a win gets past the boss", () => {
    const r = journeyResult({ level: 8, star: 1, finishedOrder: ["bot-1", "you"], before: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 }, seen: new Set() })!;
    expect(r.won).toBe(false);
    expect(r.lostLine).toBe("Only a win gets past Card Shark. One more go?");
  });
});

describe("Tricks on the first table", () => {
  const used = { blockers: 1, draws: 1, startJokers: 0 };
  test("an assisted win unlocks Sneak Peek", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set(), used })!;
    expect(r.newTricks).toEqual(["peek"]);
  });
  test("a loss grants no level reward", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: SHITHEAD, before: {}, seen: new Set(), used })!;
    expect(r.won).toBe(false);
    expect(r.newTricks).toEqual([]);
  });
  test("a clean win also unlocks Sneak Peek", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!;
    expect(r.newTricks).toEqual(["peek"]);
  });
});

describe("permanent level unlocks", () => {
  const chain = (n: number): JourneyProgress => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) as JourneyProgress;
  test("first pass of level 4 earns a Joker Blocker and a Starting Joker", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: WIN, before: chain(3), seen: new Set() })!;
    expect(r.newTricks).toEqual(["blockers", "startJokers"]);
  });
  test("a replay of level 4 earns nothing", () => {
    const r = journeyResult({ level: 4, star: 2, finishedOrder: WIN, before: chain(4), seen: new Set() })!;
    expect(r.newTricks).toEqual([]);
  });
  test("first pass of level 3 unlocks Extra Draw", () => {
    const r = journeyResult({ level: 3, star: 1, finishedOrder: WIN, before: chain(2), seen: new Set() })!;
    expect(r.newTricks).toEqual(["draws"]);
  });
  test("a loss earns nothing", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: SHITHEAD, before: chain(3), seen: new Set() })!;
    expect(r.newTricks).toEqual([]);
  });
  test("level 4 outro is Punk's hand-over", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: WIN, before: chain(3), seen: new Set() })!;
    expect(r.outro?.speaker).toBe("Punk");
    expect(r.outro?.text).toBe("Fine. You won. Take these: a Joker Blocker and a Joker. Glitter loves her jokers. Might come in useful on your journey.");
  });
});

describe("results at the human exit", () => {
  test.each([1, 2, 3])("place %i gets the same rewards before the other bots finish", (place) => {
    const order = ["bot-1", "bot-2", "bot-3"];
    order.splice(place - 1, 0, "you");
    const input = { level: 1, star: 1 as const, before: {}, seen: new Set<string>() };
    const early = journeyResult({ ...input, finishedOrder: order.slice(0, place), players: 4 });
    expect(early).toEqual(journeyResult({ ...input, finishedOrder: order }));
    expect(early?.earned).toBe(place === 1 ? 3 : 2);
    expect(early?.rewards).toContain("journey-first-steps");
  });

  test("second place cannot unlock a boss or a duel", () => {
    for (const [level, star, players] of [[5, 1, 4], [1, 1, 2]] as const) {
      const result = journeyResult({ level, star, players, finishedOrder: ["bot-1", "you"], before: {}, seen: new Set() });
      expect(result).toMatchObject({ won: false, improved: false, rewards: [] });
    }
  });
});

describe("results independent of the old difficulty selector", () => {
  const base = { level: 1, star: 1 as const, before: {}, seen: new Set<string>() };
  for (const kind of ["draws", "blockers", "startJokers"] as const) {
    test(`using ${kind} earns one star even in first place`, () => {
      const used = { blockers: 0, draws: 0, startJokers: 0, [kind]: 1 };
      for (const finishedOrder of [WIN, LOSE]) {
        expect(journeyResult({ ...base, finishedOrder, used })).toMatchObject({
          earned: 1, progressValue: 1, bestStar: 1, nextLevel: 2, newTricks: ["peek"],
        });
      }
      expect(journeyResult({ ...base, finishedOrder: WIN, used, before: { 1: 3 } }))
        .toMatchObject({ earned: 1, bestStar: 3, improved: false });
    });
  }
  test("a boss clear opens the next level with no earned stars or star retry", () => {
    for (const draws of [0, 1]) {
      const result = journeyResult({ ...base, level: 5, finishedOrder: ["you", "bot-1"],
        before: { 1: 1, 2: 1, 3: 1, 4: 1 }, used: { blockers: 0, draws, startJokers: 0 } });
      expect(result).toMatchObject({ earned: 0, progressValue: 1, won: true, canRetry: false, nextLevel: 6 });
    }
  });
});
