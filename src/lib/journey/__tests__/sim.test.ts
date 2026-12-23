import { describe, expect, test } from "vitest";
import { DEFAULT_GAMES, DEFAULT_HUMAN_SKILL, DEFAULT_HUMAN_STEALS, formatFormatTable, formatTable, lateMeans, measureAll, measureLevel, measureLevels } from "../harness";
import { LEVEL_COUNT, LEVELS, levelById } from "../levels";
import { journeyGrant, ZERO_POWER_UPS } from "../powerUps";
import { FORMAT_LEVELS } from "./fixtures/formatLevels";

/**
 * The win-rate simulation (DEV-593). It plays thousands of games, so it only runs when asked:
 *
 *   JOURNEY_SIM=1 npx vitest run src/lib/journey/__tests__/sim.test.ts      (or: npm run journey:sim)
 *
 * JOURNEY_SIM_ONLY=formats prints only the format table, =bosses only the boss table (DEV-1165).
 * Optional: JOURNEY_SIM_GAMES (games per cell, default 300), JOURNEY_SIM_STEALS (0 to 1),
 * JOURNEY_SIM_SKILL ("average", the default, or "plain").
 * It prints the human win rate per level and star next to the targets, then (DEV-714) the win rate
 * per format: the example duel, double-deck and series levels (test data, not on the road) beside
 * three road levels for reference.
 */
const ON = process.env.JOURNEY_SIM === "1";

describe.skipIf(!ON)("journey win-rate simulation", () => {
  test.skipIf(["formats", "bosses"].includes(process.env.JOURNEY_SIM_ONLY ?? ""))("prints the table", { timeout: 600_000 }, () => {
    const games = Number(process.env.JOURNEY_SIM_GAMES ?? DEFAULT_GAMES);
    const humanSteals = Number(process.env.JOURNEY_SIM_STEALS ?? DEFAULT_HUMAN_STEALS);
    const humanSkill = process.env.JOURNEY_SIM_SKILL === "plain" ? "plain" : DEFAULT_HUMAN_SKILL;
    const t0 = Date.now();
    const cells = measureAll({ games, humanSteals, humanSkill });
    const means = lateMeans(cells);
    console.log(
      `\nHuman win rate by level and star (${games} games per cell, ${humanSkill} human, takes steal windows ${humanSteals * 100}% of the time)\n\n` +
        formatTable(cells) +
        `\n\nMean over levels 5-11: star 1 ${(means[1] * 100).toFixed(1)}%, star 2 ${(means[2] * 100).toFixed(1)}%, star 3 ${(means[3] * 100).toFixed(1)}%` +
        `\nStalls: ${cells.reduce((a, c) => a + c.stalls, 0)}   Took ${((Date.now() - t0) / 1000).toFixed(0)} s\n`,
    );
    expect(cells.length).toBe(LEVEL_COUNT * 3);
  });

  test.skipIf(process.env.JOURNEY_SIM_ONLY === "bosses")("prints the per-format table", { timeout: 600_000 }, () => {
    const games = Number(process.env.JOURNEY_SIM_GAMES ?? DEFAULT_GAMES);
    const humanSteals = Number(process.env.JOURNEY_SIM_STEALS ?? DEFAULT_HUMAN_STEALS);
    const humanSkill = process.env.JOURNEY_SIM_SKILL === "plain" ? "plain" : DEFAULT_HUMAN_SKILL;
    const t0 = Date.now();
    const levels = [levelById(1)!, levelById(5)!, levelById(10)!, levelById(11)!, ...FORMAT_LEVELS];
    const cells = measureLevels(levels, { games, humanSteals, humanSkill });
    console.log(
      `\nHuman win rate per format (${games} runs per row, ${humanSkill} human; a series row counts series won)\n\n` +
        formatFormatTable(cells) +
        `\n\nStalls: ${cells.reduce((a, c) => a + c.stalls, 0)}   Took ${((Date.now() - t0) / 1000).toFixed(0)} s\n`,
    );
    expect(cells.length).toBe(levels.length * 3);
  });

  // DEV-1165: every boss at stars 1 to 3 WITHOUT power-ups (the targets are measured without them:
  // fair boss decks), then one information-only row with the full set on level 5 star 1.
  test.skipIf(process.env.JOURNEY_SIM_ONLY === "formats")("prints the boss table", { timeout: 1_800_000 }, () => {
    const games = Number(process.env.JOURNEY_SIM_GAMES ?? DEFAULT_GAMES);
    const humanSteals = Number(process.env.JOURNEY_SIM_STEALS ?? DEFAULT_HUMAN_STEALS);
    const humanSkill = process.env.JOURNEY_SIM_SKILL === "plain" ? "plain" : DEFAULT_HUMAN_SKILL;
    const t0 = Date.now();
    const bosses = LEVELS.filter((l) => l.boss).map((l) => levelById(l.id)!);
    const cells = measureLevels(bosses, { games, humanSteals, humanSkill });
    const boosted = bosses.map(level => measureLevel(level, 1, {
      games, humanSteals, humanSkill, powerUps: journeyGrant(level, 1, ZERO_POWER_UPS),
    }));
    expect(boosted.every(cell => cell.stalls === 0)).toBe(true);
    const grant = { blockers: 1, draws: 2, startJoker: true };
    const withPowerUps = measureLevel(levelById(5)!, 1, { games, humanSteals, humanSkill, powerUps: grant });
    console.log(
      `\nBoss win rates, no power-ups (${games} runs per row, ${humanSkill} human; targets 30 / 20 / 12%)\n\n` +
        formatFormatTable(cells) +
        `\n\nFirst-star boss boost, no inventory used\n` + formatFormatTable(boosted) +
        `\n\nInformation only, level 5 star 1 with {blockers:1, draws:2, startJoker:true}: ` +
        `${((withPowerUps.wins / withPowerUps.runs) * 100).toFixed(1)}% (${withPowerUps.wins}/${withPowerUps.runs}, stalls ${withPowerUps.stalls})` +
        `\n\nStalls: ${cells.reduce((a, c) => a + c.stalls, 0)}   Took ${((Date.now() - t0) / 1000).toFixed(0)} s\n`,
    );
    expect(cells.length).toBe(bosses.length * 3);
  });
});
