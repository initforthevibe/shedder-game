import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { createGame, jokerCount } from "@/engine";
import { buildRoomConfig, oneDeck } from "@/lib/game/config";
import { PRACTICE_BOT_IDS, PRACTICE_YOU_ID } from "@/lib/game/practiceBots";
import { formatOf, formatProblem, STANDARD_FORMAT, withDecks } from "../format";
import { LEVELS } from "../levels";
import { seededRandom } from "../rand";
import { journeyTable, journeyTableFor } from "../table";
import { ruleSetFor, ruleSetForLevel } from "../tiers";
import { DOUBLE_DECK_LEVEL, DUEL_LEVEL, FORMAT_LEVELS, SERIES_LEVEL } from "./fixtures/formatLevels";

describe("format model", () => {
  test("road levels have no format (standard, one deck); every boss level is a one-deck duel (DEV-1002)", () => {
    for (const lv of LEVELS) {
      expect(formatProblem(lv)).toBeNull();
      if (lv.boss) expect(formatOf(lv)).toEqual({ kind: "duel", decks: 1 });
      else {
        expect(lv.format).toBeUndefined();
        expect(formatOf(lv)).toEqual(STANDARD_FORMAT);
      }
    }
  });

  test("the example levels are valid: a 1v1 duel, a three-bot double deck and a 1v1 best of 3", () => {
    for (const lv of FORMAT_LEVELS) expect(formatProblem(lv)).toBeNull();
    expect(formatOf(DUEL_LEVEL)).toEqual({ kind: "duel", decks: 2 });
    expect(DUEL_LEVEL.opponents).toHaveLength(1);
    expect(DOUBLE_DECK_LEVEL.opponents).toHaveLength(3);
    expect(formatOf(SERIES_LEVEL)).toEqual({ kind: "series", decks: 2, bestOf: 3 });
  });

  test("the example levels are test data, not on the road", () => {
    const titles = new Set(LEVELS.map((l) => l.title));
    for (const lv of FORMAT_LEVELS) expect(titles.has(lv.title)).toBe(false);
    expect(LEVELS).toHaveLength(11);
  });

  test("formatProblem catches a wrong number of opponents and a bad series", () => {
    const [a, b, c] = DOUBLE_DECK_LEVEL.opponents;
    expect(formatProblem({ ...DUEL_LEVEL, opponents: [a, b] })).toMatch(/duel needs 1/);
    expect(formatProblem({ ...DOUBLE_DECK_LEVEL, opponents: [] })).toMatch(/1 to 3/);
    expect(formatProblem({ ...DOUBLE_DECK_LEVEL, opponents: [a, b, c, a] })).toMatch(/1 to 3/);
    expect(formatProblem({ ...DOUBLE_DECK_LEVEL, opponents: [a] })).toBeNull();
    expect(formatProblem({ ...DOUBLE_DECK_LEVEL, opponents: [a, b] })).toBeNull();
    expect(formatProblem({ ...SERIES_LEVEL, format: { kind: "series", decks: 2 } })).toMatch(/best of 3/);
    expect(formatProblem({ ...DUEL_LEVEL, format: { kind: "duel", decks: 2, bestOf: 3 } })).toMatch(/only a series/);
    expect(formatProblem({ ...DUEL_LEVEL, base: { ...DUEL_LEVEL.base, deckCount: 2 } })).toMatch(/one deck/);
  });
});

describe("withDecks (journey only)", () => {
  test("the same object when the deck count already matches", () => {
    const one = buildRoomConfig({ preset: "sa" });
    expect(withDecks(one, 1)).toBe(one);
  });

  test("two decks, the joker count written out and unchanged", () => {
    for (const jokers of [0, 1, 2, 4, 6, 8]) {
      const one = buildRoomConfig({ preset: "sa", powers: { reset: "2", burn: "10" }, jokers });
      const two = withDecks(one, 2);
      expect(two.deckCount).toBe(2);
      expect(two.jokers).toBe(jokers);
      expect(jokerCount(two)).toBe(jokers);
      expect({ ...two, deckCount: 1 }).toEqual({ ...one, jokers });
    }
  });
});

describe("rooms and leagues stay one deck", () => {
  test("buildRoomConfig ignores a requested second deck, and the start route's oneDeck strips a journey one", () => {
    expect(buildRoomConfig({ preset: "sa", deckCount: 2 }).deckCount).toBe(1);
    const journeyTwo = ruleSetForLevel(DOUBLE_DECK_LEVEL, 1)!;
    expect(journeyTwo.deckCount).toBe(2);
    expect(oneDeck(journeyTwo).deckCount).toBe(1);
  });

  test("the room start route still forces one deck", () => {
    const route = readFileSync(join(process.cwd(), "src/app/api/rooms/[id]/start/route.ts"), "utf8");
    expect(route).toMatch(/oneDeck\(/);
  });

  test("only the journey imports the two-deck helper", () => {
    const root = join(process.cwd(), "src");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(name)) {
          const rel = relative(root, path);
          if (rel.startsWith("lib/journey/")) continue;
          const text = readFileSync(path, "utf8");
          if (/journey\/format["']/.test(text) && /\bwithDecks\b/.test(text)) offenders.push(rel);
          if (/\bwithDecks\b/.test(text) && !/journey/.test(text)) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});

describe("rulesets per format", () => {
  test("every road level is unchanged: one deck, star 1 is the base itself", () => {
    for (const lv of LEVELS) {
      if (lv.deck) expect(ruleSetFor(lv.id, 1)).toEqual({ ...lv.base, removedRanks: lv.deck.without });
      else expect(ruleSetFor(lv.id, 1)).toBe(lv.base);
      for (const star of [1, 2, 3] as const) {
        expect(ruleSetFor(lv.id, star)!.deckCount).toBe(1);
        expect(ruleSetForLevel(lv, star)).toEqual(ruleSetFor(lv.id, star));
      }
    }
  });

  test("a two-deck level is two decks at every star, star 3 with its own power change (a boss keeps its powers, DEV-1165)", () => {
    for (const lv of [DUEL_LEVEL, DOUBLE_DECK_LEVEL, SERIES_LEVEL]) {
      for (const star of [1, 2, 3] as const) expect(ruleSetForLevel(lv, star)!.deckCount).toBe(2);
      expect(ruleSetForLevel(lv, 2)!.prison.tableLock).toBe(true);
      const s3 = ruleSetForLevel(lv, 3)!;
      expect(s3.prison.noSafetyNet).toBe(true);
      if (lv.boss) expect(s3.powers?.mirror).toBe("5");
      else expect(s3.powers?.mirror).toBeUndefined();
    }
  });
});

describe("journey tables per format", () => {
  test("road levels still seat you and three bots on bot-1..3; a boss level seats you and the boss", () => {
    for (const lv of LEVELS) {
      const t = journeyTable(lv.id, 1, seededRandom(lv.id))!;
      if (lv.boss) {
        expect(t.seats.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, "bot-1"]);
        expect(t.seats[1].display_name).toBe(lv.boss);
      } else {
        expect(t.format).toEqual(STANDARD_FORMAT);
        expect(t.seats.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, ...PRACTICE_BOT_IDS]);
      }
    }
  });

  test("a duel seats you and bot-1; a two-bot table seats bot-1 and bot-2", () => {
    const duel = journeyTableFor(DUEL_LEVEL, 1, seededRandom(1))!;
    expect(duel.seats.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, "bot-1"]);
    expect(duel.seats[1].display_name).toBe(DUEL_LEVEL.opponents[0].name);
    expect(duel.config.deckCount).toBe(2);
    const twoBots = journeyTableFor({ ...DOUBLE_DECK_LEVEL, opponents: DOUBLE_DECK_LEVEL.opponents.slice(0, 2) }, 2, seededRandom(3))!;
    expect(twoBots.seats.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, "bot-1", "bot-2"]);
    expect(new Set(twoBots.seats.map((s) => s.avatar)).size).toBe(3);
  });

  test("a level whose format does not fit its opponents gives no table", () => {
    expect(journeyTableFor({ ...DUEL_LEVEL, opponents: DOUBLE_DECK_LEVEL.opponents }, 1)).toBeNull();
  });

  test("the engine deals every example table at every star", () => {
    for (const lv of FORMAT_LEVELS) {
      for (const star of [1, 2, 3] as const) {
        const t = journeyTableFor(lv, star, seededRandom(9))!;
        const g = createGame({ seed: "f", playerIds: t.seats.map((s) => s.profile_id), config: t.config });
        expect(g.seats).toHaveLength(lv.opponents.length + 1);
        const total = g.drawPile.length + g.seats.reduce((a, s) => a + s.hand.length + s.faceUp.length + s.hole.length, 0);
        expect(total).toBe(104 + jokerCount(t.config));
      }
    }
  });
});
