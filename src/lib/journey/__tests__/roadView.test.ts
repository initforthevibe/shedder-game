import { describe, expect, test } from "vitest";
import { LEVELS } from "../levels";
import type { JourneyProgress } from "../progress";
import {
  backdropFor,
  currentLevelId,
  defaultStar,
  isPlayableTier,
  nodeX,
  roadGeometry,
  roadNodes,
  tierChanges,
  tierChoices,
  unlockHint,
  zigzagOffset,
} from "../roadView";
import { ruleSetFor } from "../tiers";

describe("road nodes", () => {
  test("a fresh road: level 1 is the current open level, the rest are locked", () => {
    const nodes = roadNodes({});
    expect(nodes).toHaveLength(11);
    expect(nodes[0]).toMatchObject({ state: "available", stars: 0, current: true });
    expect(nodes.slice(1).every((n) => n.state === "locked" && !n.current)).toBe(true);
  });

  test("beaten levels show their stars and the next level becomes current", () => {
    const progress: JourneyProgress = { 1: 3, 2: 1 };
    const nodes = roadNodes(progress);
    expect(nodes[0]).toMatchObject({ state: "beaten", stars: 3, current: false });
    expect(nodes[1]).toMatchObject({ state: "beaten", stars: 1, current: false });
    expect(nodes[2]).toMatchObject({ state: "available", current: true });
    expect(nodes[3].state).toBe("locked");
    expect(currentLevelId(progress)).toBe(3);
  });

  test("boss wins unlock the next table without showing stars, even on legacy saves", () => {
    const nodes = roadNodes({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 3 });
    expect(nodes[4]).toMatchObject({ boss: true, state: "beaten", stars: 0 });
    expect(nodes[5].current).toBe(true);
  });

  test("with every level beaten nothing is current", () => {
    const all: JourneyProgress = {};
    for (let l = 1; l <= 11; l++) all[l] = 1;
    expect(currentLevelId(all)).toBeNull();
    expect(roadNodes(all).some((n) => n.current)).toBe(false);
  });

  test("bosses come from the level data", () => {
    const bosses = roadNodes({}).filter((n) => n.boss).map((n) => n.level.id);
    expect(bosses).toEqual(LEVELS.filter((l) => l.boss).map((l) => l.id));
  });
});

describe("zig-zag and geometry", () => {
  test("offsets repeat centre, right, centre, left", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(zigzagOffset)).toEqual([0, 1, 0, -1, 0, 1, 0, -1]);
    expect(zigzagOffset(-1)).toBe(-1);
  });

  test("x stays inside the road and the path joins every node", () => {
    const geo = roadGeometry(roadNodes({}));
    expect(geo.points).toHaveLength(11);
    expect(geo.segments).toHaveLength(10);
    for (const p of geo.points) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(100);
    }
    expect(nodeX(1)).toBe(76);
    expect(nodeX(-1)).toBe(24);
    expect(geo.points[1].y - geo.points[0].y).toBeGreaterThan(0);
  });

  test("every level has a backdrop file name", () => {
    for (const l of LEVELS) expect(backdropFor(l.id)).toMatch(/^\/journey\/\d\d-[a-z]+\.webp$/);
    expect(backdropFor(10)).toBe("/journey/10-townhall.webp");
    expect(backdropFor(11)).toBe("/journey/11-throne.webp");
    expect(backdropFor(12)).toBeNull();
  });
});

describe("star tiers", () => {
  test("star 1 is open once the level is, star 2 needs star 1, star 3 needs star 2", () => {
    const states = (p: JourneyProgress, level: number) => tierChoices(level, p).map((t) => t.state);
    expect(states({}, 1)).toEqual(["open", "locked", "locked"]);
    expect(states({ 1: 1 }, 1)).toEqual(["earned", "open", "locked"]);
    expect(states({ 1: 2 }, 1)).toEqual(["earned", "earned", "open"]);
    expect(states({ 1: 3 }, 1)).toEqual(["earned", "earned", "earned"]);
  });

  test("a locked level has every tier locked", () => {
    expect(tierChoices(4, { 1: 1 }).map((t) => t.state)).toEqual(["locked", "locked", "locked"]);
    expect(isPlayableTier(4, 1, { 1: 1 })).toBe(false);
  });

  test("earned and open tiers are playable, locked ones are not", () => {
    const p: JourneyProgress = { 1: 2 };
    expect(isPlayableTier(1, 1, p)).toBe(true);
    expect(isPlayableTier(1, 3, p)).toBe(true);
    expect(isPlayableTier(2, 2, p)).toBe(false);
  });

  test("the default star is the next one to earn, capped at 3", () => {
    expect(defaultStar(1, {})).toBe(1);
    expect(defaultStar(1, { 1: 1 })).toBe(2);
    expect(defaultStar(1, { 1: 3 })).toBe(3);
  });

  test("the unlock hint names the level before, and is empty for an open level", () => {
    expect(unlockHint(1, {})).toBe("");
    expect(unlockHint(2, {})).toContain("Grandma's Kitchen");
    expect(unlockHint(2, { 1: 1 })).toBe("");
  });
});

describe("tier descriptions come from the real config difference", () => {
  test("star 2 turns the table lock on, star 3 the expert rule", () => {
    for (const l of LEVELS) {
      expect(ruleSetFor(l.id, 1)?.prison.tableLock).toBeFalsy();
      expect(tierChanges(l.id, 2).some((t) => t.startsWith("Table lock on"))).toBe(true);
      expect(tierChanges(l.id, 3).some((t) => t.startsWith("Expert"))).toBe(true);
      expect(tierChanges(l.id, 2).some((t) => t.startsWith("Expert"))).toBe(false);
      expect(tierChanges(l.id, 3).some((t) => t.startsWith("Table lock"))).toBe(false);
    }
  });

  test("star 3 names the power it adds or removes on the road (level 1 gains Reverse, level 7 loses Reset); bosses change no power", () => {
    expect(tierChanges(1, 3).join(" ")).toContain("Reverse on the Q is added");
    expect(tierChanges(7, 3).join(" ")).toContain("Reset is gone");
    for (const id of [5, 6, 8, 9, 10, 11]) {
      const text = tierChanges(id, 3).join(" ");
      expect(text).not.toMatch(/is gone|is added|moves to/);
      expect(text).toContain("Expert");
    }
  });

  test("a higher star always says the bots go after you harder; star 1 is mild or straight", () => {
    expect(tierChanges(3, 2).join(" ")).toContain("go after you harder");
    expect(tierChanges(3, 3).join(" ")).toContain("go after you harder");
    expect(tierChanges(1, 1)).toEqual(["The level's own rules.", "The bots play it straight."]);
    expect(tierChanges(10, 1)[1]).toBe("The bots keep a mild eye on you.");
  });

  test("an unknown level gives nothing", () => {
    expect(tierChanges(99, 2)).toEqual([]);
  });
});
