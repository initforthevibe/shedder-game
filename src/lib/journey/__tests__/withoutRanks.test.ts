import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, test } from "vitest";
import { advancedConfig, buildDeck, createGame, rulesetProblem, standardConfig } from "@/engine";
import type { RuleConfig } from "@/engine";
import { buildRoomConfig, customRulesetProblem, oneDeck } from "@/lib/game/config";
import { customRulesetShapeProblem } from "@/lib/game/customRuleset";
import { activeRulesFor } from "@/lib/game/activeRules";
import { tourCards } from "@/lib/game/tips/tour";
import { withoutRanks } from "../format";
import { LEVELS } from "../levels";
import { playGame } from "../simulate";
import { journeyTable } from "../table";
import { ruleSetFor } from "../tiers";
import { seededRandom } from "../rand";

describe("buildDeck with removedRanks (DEV-826)", () => {
  test("a ruleset without the field deals today's deck, byte for byte", () => {
    const deck = buildDeck(standardConfig(1));
    expect(deck).toHaveLength(52);
    expect(deck.filter((c) => c.rank === "A")).toHaveLength(4);
    // The ids and their order are what a stored game was built from.
    expect(deck.slice(0, 3).map((c) => c.id)).toEqual(["0-S-2", "0-S-3", "0-S-4"]);
    expect(buildDeck({ ...standardConfig(1), removedRanks: undefined })).toEqual(deck);
    expect(buildDeck({ ...standardConfig(1), removedRanks: [] })).toEqual(deck);
    expect(buildDeck(advancedConfig(1))).toHaveLength(54);
    expect(buildDeck(standardConfig(2))).toHaveLength(104);
  });

  test("without Aces: 48 cards, no Ace, ids unique and the rest unchanged", () => {
    const full = buildDeck(standardConfig(1));
    const deck = buildDeck({ ...standardConfig(1), removedRanks: ["A"] });
    expect(deck).toHaveLength(48);
    expect(deck.some((c) => c.rank === "A")).toBe(false);
    expect(new Set(deck.map((c) => c.id)).size).toBe(48);
    expect(deck).toEqual(full.filter((c) => c.rank !== "A"));
  });

  test("deals 9 per seat: 4 players leave a draw pile of 12, 3 leave 21, 2 leave 30", () => {
    const config = withoutRanks(standardConfig(1), ["A"]);
    for (const [n, draw] of [[4, 12], [3, 21], [2, 30]] as const) {
      const ids = ["p1", "p2", "p3", "p4"].slice(0, n);
      const g = createGame({ seed: `deal-${n}`, playerIds: ids, config });
      expect(g.drawPile).toHaveLength(draw);
      expect([...g.drawPile, ...g.seats.flatMap((x) => [...x.hand, ...x.faceUp, ...x.hole])].some((c) => c.rank === "A")).toBe(false);
      for (const seat of g.seats) {
        expect(seat.hand).toHaveLength(3);
        expect(seat.faceUp).toHaveLength(3);
        expect(seat.hole).toHaveLength(3);
      }
    }
  });

  test("full games on 48 cards finish for several seeds and never reference an Ace", { timeout: 120_000 }, () => {
    const config = withoutRanks(standardConfig(1), ["A"]);
    for (const players of [["you", "bot-1"], ["you", "bot-1", "bot-2"], ["you", "bot-1", "bot-2", "bot-3"]]) {
      for (let i = 0; i < 12; i++) {
        const r = playGame({ config, seed: `aceless-${players.length}-${i}`, playerIds: players, maxSteps: 6000, breakLoops: true });
        expect(r.finished, `${players.length} players, seed ${i}`).toBe(true);
        expect(r.botViolations).toBe(0);
        expect(r.finishedOrder).toHaveLength(players.length);
        expect(r.moves.some((m) => /(^|[^\w])\d-[SHDC]-A\b/.test(m))).toBe(false);
      }
    }
  });
});

describe("withoutRanks (journey only)", () => {
  test("the same object for no ranks; a copy with the field otherwise", () => {
    const c = standardConfig(1);
    expect(withoutRanks(c, [])).toBe(c);
    const a = withoutRanks(c, ["A"]);
    expect(a.removedRanks).toEqual(["A"]);
    expect(c.removedRanks).toBeUndefined();
  });

  test("a rank that holds a power cannot be removed", () => {
    expect(() => withoutRanks(advancedConfig(1), ["A"])).toThrow(/holds a power/);
    expect(() => withoutRanks(standardConfig(1), ["10"])).toThrow(/holds a power/);
    expect(rulesetProblem({ reset: "2" }, 0, ["2"])).toMatch(/holds a power/);
    expect(rulesetProblem({ reset: "2" }, 0, ["A"])).toBeNull();
    expect(rulesetProblem({ reset: "2" }, 0, ["JOKER"])).toMatch(/bad removed rank/);
    expect(rulesetProblem({ reset: "2" }, 0, ["A", "A"])).toMatch(/twice/);
    expect(rulesetProblem({ reset: "2" }, 0, "A")).toMatch(/list/);
  });

  test("only src/lib/journey imports the helper", () => {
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
          if (/\bwithoutRanks\b/.test(text) && !/journey/.test(text)) offenders.push(rel);
          if (/journey\/format["']/.test(text) && /\bwithoutRanks\b/.test(text)) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});

describe("rooms, leagues and saved rulesets refuse the field", () => {
  test("customRulesetProblem and customRulesetShapeProblem", () => {
    expect(customRulesetProblem({ powers: { reset: "2" }, jokers: 0, removedRanks: ["A"] })).toMatch(/not allowed/);
    expect(customRulesetProblem({ removedRanks: [] })).toMatch(/not allowed/);
    expect(customRulesetProblem({ powers: { reset: "2" }, jokers: 0 })).toBeNull();
    const ok = { powers: { reset: "2" }, jokers: 0, fourKindSteal: true, counterEight: false };
    expect(customRulesetShapeProblem(ok)).toBeNull();
    expect(customRulesetShapeProblem({ ...ok, removedRanks: ["A"] })).toMatch(/not allowed/);
  });

  test("buildRoomConfig never produces the field, even when one is sent", () => {
    const input = { preset: "basic", removedRanks: ["A"] } as unknown as Parameters<typeof buildRoomConfig>[0];
    expect(buildRoomConfig(input).removedRanks).toBeUndefined();
  });

  test("the start route's oneDeck drops a stored removedRanks", () => {
    const stored = withoutRanks(standardConfig(1), ["A"]);
    const fixed = oneDeck(stored);
    expect(fixed.removedRanks).toBeUndefined();
    expect(buildDeck(fixed)).toHaveLength(52);
    const full = standardConfig(1);
    expect(oneDeck(full)).toBe(full);
  });
});

describe("level data", () => {
  test("only level 1 plays without Aces, at every star", () => {
    for (const lv of LEVELS) {
      for (const star of [1, 2, 3] as const) {
        const c = ruleSetFor(lv.id, star) as RuleConfig;
        if (lv.id === 1) expect(c.removedRanks, `level 1 star ${star}`).toEqual(["A"]);
        else expect(c.removedRanks, `level ${lv.id} star ${star}`).toBeUndefined();
      }
    }
    expect(LEVELS[0].deck).toEqual({ without: ["A"] });
    expect(LEVELS.filter((l) => l.deck).map((l) => l.id)).toEqual([1]);
  });

  test("journeyTable level 1 carries the field at stars 1-3, level 2 does not", () => {
    for (const star of [1, 2, 3]) {
      expect(journeyTable(1, star, seededRandom(1))!.config.removedRanks).toEqual(["A"]);
      expect(journeyTable(2, star, seededRandom(1))!.config.removedRanks).toBeUndefined();
    }
  });

  test("level 1 never gives the Ace a power, and the rules line says so", () => {
    for (const star of [1, 2, 3] as const) {
      expect(Object.values(ruleSetFor(1, star)!.powers ?? {})).not.toContain("A");
    }
    expect(LEVELS[0].rulesLine).toBe("Standard, no Aces");
    expect(LEVELS.slice(1).every((l) => !/no Aces/i.test(l.rulesLine))).toBe(true);
  });
});

describe("copy", () => {
  test("the table's own rules say 'No Aces in this deck' only when ranks are out", () => {
    expect(activeRulesFor(standardConfig(1)).deckNote).toBeNull();
    expect(activeRulesFor(ruleSetFor(1, 1)!).deckNote).toBe("No Aces in this deck");
    expect(activeRulesFor(withoutRanks(standardConfig(1), ["K", "A"])).deckNote).toBe("No Kings or Aces in this deck");
  });

  test("the practice tour lists it as a Deck row", () => {
    const last = tourCards(ruleSetFor(1, 1)!).at(-1)!;
    expect(last.rows).toContainEqual({ label: "Deck", text: "No Aces in this deck" });
    expect(tourCards(standardConfig(1)).at(-1)!.rows!.some((r) => r.label === "Deck")).toBe(false);
  });
});
