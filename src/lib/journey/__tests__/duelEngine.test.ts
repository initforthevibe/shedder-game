import { describe, expect, test } from "vitest";
import { jokerCount } from "@/engine";
import { buildRoomConfig } from "@/lib/game/config";
import { difficultyFor } from "../difficulty";
import { withDecks } from "../format";
import { LEVEL_COUNT } from "../levels";
import { playGame } from "../simulate";

/**
 * DEV-714: the engine plays a 2-player, 2-deck game with 6 jokers to the end, without errors or
 * stalls, with every interrupt the duel formats lean on: slap windows (prison.slap), joker
 * stand-offs, Ace nominations, and Skip and Reverse with a single opponent. Seeded, so the same
 * games every run. The bots and the reference human play from the journey's simulator, with
 * `breakLoops` on: two fixed policies can otherwise pass a pair of Aces back and forth for ever with
 * the draw pile empty (a policy loop, not an engine fault: a legal move always exists, and a real
 * player varies). The last test keeps the human policy fixed and checks the bot alone escapes the cycle.
 */
const ADVANCED = { reset: "2", mirror: "5", under: "7", burn: "10", skip: "8", reverse: "Q", nominate: "A" } as const;
const CONFIG = withDecks(
  buildRoomConfig({ preset: "sa", powers: ADVANCED, jokers: 6, turnSeconds: 0, prison: { slap: true, reverseOnDoubles: true } }),
  2,
);
const GAMES = 150;

describe("2 players, 2 decks, 6 jokers", () => {
  test("the config is what the duel needs", () => {
    expect(CONFIG.deckCount).toBe(2);
    expect(jokerCount(CONFIG)).toBe(6);
    expect(CONFIG.prison.slap).toBe(true);
  });

  test(`${GAMES} seeded games all finish, nobody stalls, the bots never break a rule, every interrupt shows up`, { timeout: 120_000 }, () => {
    const totals: Record<string, number> = {};
    let humanWins = 0;
    for (let i = 0; i < GAMES; i++) {
      // Half the games with the hardest bot dials, half with today's practice bots.
      const difficulty = i % 2 === 0 ? difficultyFor(LEVEL_COUNT, 3) : undefined;
      const r = playGame({
        config: CONFIG,
        seed: `duel-2deck-${i}`,
        playerIds: ["you", "bot-1"],
        difficulty,
        humanSkill: i % 3 === 0 ? "plain" : "average",
        humanSteals: 0.5,
        maxSteps: 4000,
        breakLoops: true,
      });
      expect(r.finished, `game ${i} stalled after ${r.moves.length} moves`).toBe(true);
      expect(r.botViolations).toBe(0);
      expect(r.finishedOrder).toHaveLength(2);
      expect(new Set(r.finishedOrder)).toEqual(new Set(["you", "bot-1"]));
      if (r.humanWon) humanWins++;
      for (const [k, v] of Object.entries(r.eventCounts)) totals[k] = (totals[k] ?? 0) + v;
    }
    for (const type of [
      "SLAP_WINDOW_OPENED",
      "SLAP_PENALTY",
      "JOKER_THROWN",
      "JOKER_COUNTERED",
      "JOKER_EATEN",
      "NOMINATED",
      "PLAYERS_SKIPPED",
      "DIRECTION_REVERSED",
      "PILE_BURNED",
      "PLAYER_OUT",
    ]) {
      expect(totals[type] ?? 0, `${type} never happened`).toBeGreaterThan(0);
    }
    // Both sides win some: neither seat is stuck.
    expect(humanWins).toBeGreaterThan(0);
    expect(humanWins).toBeLessThan(GAMES);
  });
});

describe("without varying the simulated human’s moves", () => {
  test("the bot escapes the old eight-action duel cycle", () => {
    // Seed 7 with the hardest dials used to loop (found while building DEV-714).
    const r = playGame({
      config: CONFIG,
      seed: "duel-2deck-7",
      playerIds: ["you", "bot-1"],
      difficulty: difficultyFor(LEVEL_COUNT, 3),
      humanSkill: "average",
      humanSteals: 0.5,
      maxSteps: 2000,
    });
    expect(r.botViolations).toBe(0);
    expect(r.loopsBroken).toBe(0);
    expect(r.finished).toBe(true);
    expect(new Set(r.finishedOrder)).toEqual(new Set(["you", "bot-1"]));
  });
});
