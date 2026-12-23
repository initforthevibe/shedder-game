import { expect, test } from "vitest";
import { formatOf } from "../format";
import { LEVELS } from "../levels";
import { difficultyFor, STARS } from "../difficulty";
import { ruleSetFor } from "../tiers";
import { playGame, SIM_PLAYER_IDS } from "../simulate";
import { starsForFinish } from "../pass";

// Boss duels end at first out. sim.test.ts runs them with the boss deal and
// series rules. Only regular tables need a second run through the last seat.
const fullRoad = process.env.JOURNEY_SIM === "1" && !process.env.JOURNEY_SIM_ONLY;
test.skipIf(!fullRoad)("all regular road games finish with legal bot moves", { timeout: 600_000 }, () => {
  const games = Number(process.env.JOURNEY_SIM_GAMES ?? 300);
  const stalls: string[] = [];
  for (const star of STARS) {
    for (const level of LEVELS) {
      if (formatOf(level).kind !== "standard") continue;
      const config = ruleSetFor(level.id, star)!;
      const difficulty = difficultyFor(level.id, star);
      const players = level.opponents.length + 1;
      let passed = 0;
      for (let i = 0; i < games; i++) {
        const seed = `journey-${level.id}-${star}-${i}`;
        const result = playGame({ config, difficulty, seed, playerIds: SIM_PLAYER_IDS.slice(0, players), humanSkill: "average", humanSteals: 0.5 });
        expect(result.botViolations, seed).toBe(0);
        if (!result.finished) stalls.push(seed);
        if (starsForFinish(result.finishedOrder, false, players) > 0) passed++;
      }
      console.log({ star, level: level.id, passed, stalls: stalls.length });
    }
  }
  expect(stalls).toEqual([]);
});

// Historical four-seat reproductions, including levels that became duels.
// Keep playing after the human goes out to exercise bot-only endgames too.
test("formerly stuck deals finish without changing the scripted human's policy", () => {
  const cases = [
    [2, 217], [3, 78], [3, 149], [4, 7], [4, 101], [4, 156],
    [5, 193], [5, 283], [6, 11], [7, 126], [7, 214], [7, 222],
    [7, 277], [7, 284], [7, 299], [8, 100], [10, 55], [10, 65],
    [10, 165], [10, 189], [11, 29], [11, 54], [11, 126],
  ];
  for (const [level, index] of cases) {
    const seed = `journey-${level}-1-${index}`;
    const result = playGame({
      config: ruleSetFor(level, 1)!, difficulty: difficultyFor(level, 1),
      seed, humanSkill: "average", humanSteals: 0.5,
    });
    expect(result.finishedOrder, seed).toHaveLength(4);
    expect(result.botViolations, seed).toBe(0);
  }
});
