import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { advancedConfig, standardConfig } from "@/engine";
import type { RuleConfig } from "@/engine";
import { playGame } from "../simulate";
import { ZERO_DIFFICULTY } from "../difficulty";

/**
 * With no `difficulty` the bots must play exactly as they did before the journey dials existed.
 * These move-sequence hashes were recorded from origin/main (the botMove / botToAct of DEV-590,
 * before DEV-593) with the headless driver, a full game each, human on the reference policy. If one
 * changes, practice bots changed behaviour: that is never intended by a journey change. Re-recorded
 * once for DEV-668 (a 10 now plays on a 7 without Tens go low) and once for DEV-1172 (a player may
 * quick-play a drawn card of the rank they just played: standard baseline-d); the unchanged games kept
 * their hashes.
 */
const timed = (c: RuleConfig): RuleConfig => ({ ...c, timers: { ...c.timers, jokerMs: 6000, nominationMs: 20000 } });

const RECORDED: { name: string; config: RuleConfig; seed: string; moves: number; hash: string }[] = [
  { name: "standard", config: timed(standardConfig(1)), seed: "baseline-a", moves: 102, hash: "e4db2cc794ce14ea" },
  { name: "standard", config: timed(standardConfig(1)), seed: "baseline-b", moves: 128, hash: "29ffa648525450f5" },
  { name: "standard", config: timed(standardConfig(1)), seed: "baseline-c", moves: 81, hash: "df0af03d7090fa64" },
  { name: "standard", config: timed(standardConfig(1)), seed: "baseline-d", moves: 77, hash: "420928fb6ced9a0d" },
  { name: "advanced", config: timed(advancedConfig(1)), seed: "baseline-a", moves: 141, hash: "286175cdd0005d3a" },
  { name: "advanced", config: timed(advancedConfig(1)), seed: "baseline-b", moves: 99, hash: "f75da6804b56110b" },
  { name: "advanced", config: timed(advancedConfig(1)), seed: "baseline-c", moves: 99, hash: "4d6fd20c8a3c4706" },
  { name: "advanced", config: timed(advancedConfig(1)), seed: "baseline-d", moves: 116, hash: "bbb6ce1438592fee" },
];

const hashOf = (moves: string[]) => createHash("sha256").update(moves.join("\n")).digest("hex").slice(0, 16);

describe("bots without difficulty play exactly as before", () => {
  for (const r of RECORDED) {
    test(`${r.name} ${r.seed}`, () => {
      const res = playGame({ config: r.config, seed: r.seed });
      expect(res.finished).toBe(true);
      expect(res.moves.length).toBe(r.moves);
      expect(hashOf(res.moves)).toBe(r.hash);
    });
  }

  test("an all-zero difficulty changes nothing either (no dial rolls, no random used)", () => {
    for (const r of RECORDED) {
      const res = playGame({ config: r.config, seed: r.seed, difficulty: ZERO_DIFFICULTY, random: () => 0.0001 });
      expect(hashOf(res.moves)).toBe(r.hash);
    }
  });
});
