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
  test("a first win at level 1: the outro, one star, Next level and the star-2 retry, First steps revealed", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!;
    expect(r.won).toBe(true);
    expect(r.outro?.text).toBeTruthy();
    expect(r.lostLine).toBeNull();
    expect(r.bestStar).toBe(1);
    expect(r.improved).toBe(true);
    expect(r.nextLevel).toBe(2);
    expect(r.retryStar).toBe(2);
    expect(r.rewards).toEqual(["journey-first-steps"]);
  });

  test("a win at star 3 has no retry star; a replay that does not raise the best is not an improvement", () => {
    const a = journeyResult({ level: 1, star: 3, finishedOrder: WIN, before: { 1: 2 }, seen: new Set() })!;
    expect(a.retryStar).toBeNull();
    expect(a.bestStar).toBe(3);
    const b = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: { 1: 3 }, seen: new Set() })!;
    expect(b.improved).toBe(false);
    expect(b.bestStar).toBe(3);
    expect(b.rewards).toEqual([]);
  });

  test("a loss: a kind line, retry the same star, no next level, no rewards, progress untouched", () => {
    for (const order of [LOSE, SHITHEAD]) {
      const r = journeyResult({ level: 2, star: 2, finishedOrder: order, before: { 1: 3, 2: 1 }, seen: new Set() })!;
      expect(r.won).toBe(false);
      expect(r.outro).toBeNull();
      expect(r.lostLine).toBeTruthy();
      expect(r.retryStar).toBe(2);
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

  test("a soft pass (DEV-713): level 1 at star 1 in 2nd place counts as one star, says Passed, opens level 2", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: {}, seen: new Set() })!;
    expect(r.won).toBe(true);
    expect(r.passedOnly).toBe(true);
    expect(r.place).toBe(2);
    expect(r.outro).toBeNull();
    expect(r.passedLine).toBeTruthy();
    expect(r.lostLine).toBeNull();
    expect(r.bestStar).toBe(1);
    expect(r.improved).toBe(true);
    expect(r.nextLevel).toBe(2);
    expect(r.retryStar).toBe(2);
    expect(r.rewards).toEqual(["journey-first-steps"]);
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

  test("a boss level or a higher star needs the win: 2nd place is lost", () => {
    const boss = journeyResult({ level: 5, star: 1, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: { 1: 1, 2: 1, 3: 1, 4: 1 }, seen: new Set() })!;
    expect(boss.won).toBe(false);
    expect(boss.passedOnly).toBe(false);
    const star2 = journeyResult({ level: 1, star: 2, finishedOrder: ["bot-1", "you", "bot-2", "bot-3"], before: { 1: 1 }, seen: new Set() })!;
    expect(star2.won).toBe(false);
    expect(star2.bestStar).toBe(1);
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

describe("journeyResult spend (DEV-1165)", () => {
  const used = { blockers: 1, draws: 1, startJokers: 0 };
  test("a win spends what was used", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set(), used })!;
    expect(r.spend).toEqual(used);
  });
  test("a loss spends nothing", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: SHITHEAD, before: {}, seen: new Set(), used })!;
    expect(r.won).toBe(false);
    expect(r.spend).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });
  test("no used given: nothing is spent", () => {
    const r = journeyResult({ level: 1, star: 1, finishedOrder: WIN, before: {}, seen: new Set() })!;
    expect(r.spend).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });
});

describe("newPowerUps (DEV-1165)", () => {
  const chain = (n: number): JourneyProgress => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) as JourneyProgress;
  test("first pass of level 4 earns a Joker Blocker and a Starting Joker", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: WIN, before: chain(3), seen: new Set() })!;
    expect(r.newPowerUps).toEqual({ blockers: 1, draws: 0, startJokers: 1 });
  });
  test("a replay of level 4 earns nothing", () => {
    const r = journeyResult({ level: 4, star: 2, finishedOrder: WIN, before: chain(4), seen: new Set() })!;
    expect(r.newPowerUps).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });
  test("first pass of level 3 earns 2 Extra Draws", () => {
    const r = journeyResult({ level: 3, star: 1, finishedOrder: WIN, before: chain(2), seen: new Set() })!;
    expect(r.newPowerUps).toEqual({ blockers: 0, draws: 2, startJokers: 0 });
  });
  test("a loss earns nothing", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: SHITHEAD, before: chain(3), seen: new Set() })!;
    expect(r.newPowerUps).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });
  test("level 4 outro is Punk's hand-over", () => {
    const r = journeyResult({ level: 4, star: 1, finishedOrder: WIN, before: chain(3), seen: new Set() })!;
    expect(r.outro?.speaker).toBe("Punk");
    expect(r.outro?.text).toBe("Fine. You won. Take these: a Joker Blocker and a Joker. Glitter loves her jokers. Might come in useful on your journey.");
  });
});
