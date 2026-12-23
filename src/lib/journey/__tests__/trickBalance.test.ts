import { test, expect } from "vitest";
import { LEVELS } from "../levels";
import { applyBossEdge } from "../bossEdge";
import { journeyTable } from "../table";
import { playGame } from "../simulate";
import { trickGrant, type Trick } from "../tricks";
import { journeyGrant, ZERO_POWER_UPS } from "../powerUps";

// TRICK_GAMES=300 npx vitest run src/lib/journey/__tests__/trickBalance.test.ts --disableConsoleIntercept
const games = Number(process.env.TRICK_GAMES);
test.skipIf(!games)(
  "compares Story pass rates on paired deals",
  () => {
    for (const level of LEVELS) {
      const t = journeyTable(level.id, 1, () => 0)!;
      const pairs: (Trick[] | null)[] = [
        null,
        [],
        ["peek", "mulligan"],
        ["swap", "lucky"],
        ["peek", "retry"],
        ["lucky", "retry"],
        ["peek"],
        ["mulligan", "draws"],
      ];
      // null = previous defaults (free Joker pair on bosses). Some pairs require a replay.
      // Per pair: passes, wins, forced pickups, big burns, stalls, bot violations.
      const columns = [];
      for (const pair of pairs) {
        let passes = 0,
          wins = 0,
          pickups = 0,
          burns = 0,
          stalled = 0,
          refused = 0;
        for (let i = 0; i < games; i++) {
          const r = playGame({
            seed: "story-" + level.id + "-" + i,
            config: t.config,
            playerIds: t.seats.map((s) => s.profile_id),
            difficulty: t.difficulty,
            humanSkill: "average",
            humanSteals: 0.5,
            breakLoops: true,
            setup: (s) => applyBossEdge(s, 1, t.edge),
            equipped: pair ?? [],
            powerUps: pair ? trickGrant(pair) : journeyGrant(level, 1, ZERO_POWER_UPS),
          });
          if (!r.finished) stalled++;
          refused += r.botViolations;
          if (r.finished && r.finishedOrder.at(-1) !== "you") passes++;
          if (r.humanWon) wins++;
          if (r.story?.earned.includes("swap")) pickups++;
          if (r.story?.earned.includes("lucky")) burns++;
        }
        columns.push([passes, wins, pickups, burns, stalled, refused]);
      }
      process.stdout.write(JSON.stringify({ level: level.id, pairs, columns }) + "\n");
      expect(columns.every((c) => c[4] === 0 && c[5] === 0)).toBe(true);
    }
  },
  600000,
);
