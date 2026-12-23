import { describe, expect, it } from "vitest";
import { advancedConfig, createGame } from "@/engine";
import { LEVELS, levelById } from "../levels";
import { applyBossEdge, bossEdgeFor, edgeLines, formatAtStar, NO_EDGE } from "../bossEdge";
import { formatOf } from "../format";
import { journeyTable } from "../table";
import { ruleSetForLevel } from "../tiers";


/** A seed where every deck joker starts in the draw pile (found by the loop below, so the layout is exact). */
function seedWithJokersInDraw(level: ReturnType<typeof levelById>): string {
  for (let n = 0; n < 200; n++) {
    const seed = `edge-${n}`;
    const g = createGame({ seed, playerIds: ["you", "bot-1"], config: ruleSetForLevel(level!, 1)! });
    const inSeats = g.seats.some((s) => [...s.hand, ...s.faceUp, ...s.hole].some((c) => c.rank === "JOKER"));
    if (!inSeats) return seed;
  }
  throw new Error("no seed");
}

describe("the boss edge (DEV-1165: fair, half the deck's jokers)", () => {
  it("is half the level deck's jokers, with a rematch at star 3, and only for bosses", () => {
    const jokers: Record<number, number> = { 5: 2, 6: 1, 8: 2, 9: 1, 10: 3, 11: 2 };
    for (const [id, n] of Object.entries(jokers)) {
      const lv = levelById(Number(id))!;
      expect(bossEdgeFor(lv, 1)).toEqual({ jokers: n });
      expect(bossEdgeFor(lv, 2)).toEqual({ jokers: n });
      expect(bossEdgeFor(lv, 3)).toEqual({ jokers: n, bestOf: 3 });
    }
    for (const lv of LEVELS) if (!lv.boss) expect(bossEdgeFor(lv, 3)).toEqual(NO_EDGE);
  });

  it("star 3 turns a boss duel into a 1v1 best of 3; road levels keep their format", () => {
    const shark = levelById(8)!;
    expect(formatAtStar(shark, 2, formatOf(shark))).toEqual({ kind: "duel", decks: 1 });
    expect(formatAtStar(shark, 3, formatOf(shark))).toEqual({ kind: "series", decks: 1, bestOf: 3 });
    const road = levelById(7)!;
    expect(formatAtStar(road, 3, formatOf(road))).toEqual(formatOf(road));
    const t = journeyTable(8, 3, () => 0.5)!;
    expect(t.format.kind).toBe("series");
    expect(t.seats).toHaveLength(2);
    expect(t.edge).toEqual({ jokers: 2, bestOf: 3 });
  });

  it("puts real deck jokers in the boss hand without changing any size or count", () => {
    const lv = levelById(8)!;
    const seed = seedWithJokersInDraw(lv); // every deck joker starts in the draw pile
    const g = createGame({ seed, playerIds: ["you", "bot-1"], config: ruleSetForLevel(lv, 3)! });
    const before = JSON.stringify(g);
    const e = applyBossEdge(g, 1, { jokers: 2 });
    expect(JSON.stringify(g)).toBe(before);
    const me = e.seats[1];
    expect(me.hand.filter((c) => c.rank === "JOKER")).toHaveLength(2);
    expect(me.hand).toHaveLength(3);
    expect(me.faceUp).toHaveLength(3);
    expect(me.hole).toHaveLength(3);
    expect(e.seats[0]).toEqual(g.seats[0]);
    const all = (s: typeof g) => [...s.seats.flatMap((x) => [...x.hand, ...x.faceUp, ...x.hole]), ...s.drawPile, ...s.burned];
    expect(all(e)).toHaveLength(all(g).length);
    const ids = all(e).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => id.startsWith("boss-edge-joker"))).toBe(false);
  });

  it("tops up: jokers already in hand count, and a short draw pile does not throw", () => {
    const lv = levelById(8)!;
    const g = createGame({ seed: seedWithJokersInDraw(lv), playerIds: ["you", "bot-1"], config: ruleSetForLevel(lv, 1)! });
    const once = applyBossEdge(g, 1, { jokers: 1 });
    const twice = applyBossEdge(once, 1, { jokers: 1 });
    expect(twice.seats[1].hand.filter((c) => c.rank === "JOKER")).toHaveLength(1);
    const few = structuredClone(g);
    few.drawPile = few.drawPile.filter((c) => c.rank !== "JOKER");
    few.drawPile.push({ id: "only-joker", rank: "JOKER", suit: "X" });
    const r = applyBossEdge(few, 1, { jokers: 2 });
    expect(r.seats[1].hand.filter((c) => c.rank === "JOKER")).toHaveLength(1);
    expect(r.seats[1].hand).toHaveLength(3);
  });

  it("Harambe case: a Starting Joker then the boss edge leaves one joker each and an empty draw pile", () => {
    const config = { ...advancedConfig(1), jokers: 2 };
    let seed = "";
    for (let n = 0; n < 500 && !seed; n++) {
      const g = createGame({ seed: `hb-${n}`, playerIds: ["you", "bot-1"], config });
      if (!g.seats.some((x) => [...x.hand, ...x.faceUp, ...x.hole].some((c) => c.rank === "JOKER"))) seed = `hb-${n}`;
    }
    expect(seed).not.toBe("");
    const g = createGame({ seed, playerIds: ["you", "bot-1"], config, powerUps: { 0: { blockers: 0, draws: 0, startJoker: true } } });
    const e = applyBossEdge(g, 1, { jokers: 1 });
    const count = (cs: { rank: string }[]) => cs.filter((c) => c.rank === "JOKER").length;
    expect(count(e.seats[0].hand)).toBe(1);
    expect(count(e.seats[1].hand)).toBe(1);
    expect(count(e.drawPile)).toBe(0);
    const all = (s: typeof g) => [...s.seats.flatMap((x) => [...x.hand, ...x.faceUp, ...x.hole]), ...s.drawPile, ...s.burned];
    expect(all(e)).toHaveLength(all(g).length);
  });

  it("does nothing outside the swap phase", () => {
    const lv = levelById(8)!;
    const g = createGame({ seed: "x", playerIds: ["you", "bot-1"], config: ruleSetForLevel(lv, 1)! });
    const playing = { ...g, phase: "turn" as const };
    expect(applyBossEdge(playing, 1, { jokers: 2 })).toBe(playing);
  });

  it("names the edge on the level sheet", () => {
    expect(edgeLines("Card Shark", NO_EDGE)).toEqual([]);
    expect(edgeLines("Glitter", { jokers: 2 })).toEqual(["Boss edge: Glitter steals the spotlight: 2 jokers in hand from the start."]);
    expect(edgeLines("Harambe", { jokers: 1 })[0]).toContain("1 joker in hand");
    const l = edgeLines("The Jester", { jokers: 3, bestOf: 3 });
    expect(l).toHaveLength(2);
    expect(l[1]).toBe("The Jester demands a rematch: best of 3, win two games to move on.");
  });
});
