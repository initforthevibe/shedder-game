import { describe, expect, test } from "vitest";
import { AVATARS, isLockedAvatarKey } from "@/lib/avatars";
import { PRACTICE_BOT_IDS, PRACTICE_YOU_ID } from "@/lib/game/practiceBots";
import { createGame } from "@/engine";
import { levelDifficulty } from "../difficulty";
import { LEVELS, levelById } from "../levels";
import { seededRandom } from "../rand";
import { journeyTable } from "../table";
import { ruleSetFor } from "../tiers";

describe("journeyTable", () => {
  test("you on seat 0, the opponents on bot-1.. with their own names and pictures (the boss alone at a boss level)", () => {
    for (const lv of LEVELS) {
      const t = journeyTable(lv.id, 1, seededRandom(lv.id))!;
      expect(t.seats.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, ...PRACTICE_BOT_IDS.slice(0, lv.opponents.length)]);
      expect(t.seats[0].display_name).toBe("You");
      const bots = t.seats.slice(1);
      expect([...bots.map((b) => b.display_name)].sort()).toEqual(lv.opponents.map((o) => o.name).sort());
      expect([...bots.map((b) => b.avatar)].sort()).toEqual(lv.opponents.map((o) => o.avatar).sort());
      // nobody at the table wears your picture
      expect(new Set(t.seats.map((s) => s.avatar)).size).toBe(lv.opponents.length + 1);
    }
  });

  test("carries the level's ruleset and difficulty for the star", () => {
    for (const star of [1, 2, 3] as const) {
      const t = journeyTable(5, star, seededRandom(1))!;
      expect(t.config).toEqual(ruleSetFor(5, star));
      expect(t.difficulty).toEqual(levelDifficulty(levelById(5)!, star));
      expect(t.level.id).toBe(5);
      expect(t.star).toBe(star);
    }
  });

  test("the same random gives the same table; the order of the opponents follows it", () => {
    const a = journeyTable(3, 2, seededRandom(42))!;
    const b = journeyTable(3, 2, seededRandom(42))!;
    expect(a.seats).toEqual(b.seats);
    const orders = new Set<string>();
    for (let i = 0; i < 60; i++) orders.add(journeyTable(3, 1, seededRandom(i))!.seats.slice(1).map((s) => s.avatar).join());
    expect(orders.size).toBeGreaterThan(1);
  });

  test("you wear the picture you pass, else any character the opponents do not", () => {
    expect(journeyTable(1, 1, seededRandom(1), { youAvatar: "gorilla" })!.seats[0].avatar).toBe("gorilla");
    const keys = new Set<string>(AVATARS.map((a) => a.key));
    for (let i = 0; i < 40; i++) expect(keys.has(journeyTable(2, 1, seededRandom(i))!.seats[0].avatar)).toBe(true);
    // DEV-595: the random picture is a starter, never a locked character the player has not earned
    for (let i = 0; i < 80; i++) expect(isLockedAvatarKey(journeyTable(4, 3, seededRandom(i))!.seats[0].avatar)).toBe(false);
  });

  test("a level or star that does not exist gives null", () => {
    expect(journeyTable(0, 1)).toBeNull();
    expect(journeyTable(12, 1)).toBeNull();
    expect(journeyTable(1, 4)).toBeNull();
    expect(journeyTable(1, 0)).toBeNull();
  });

  test("the engine deals a game from it", () => {
    for (const lv of LEVELS) {
      for (const star of [1, 2, 3] as const) {
        const t = journeyTable(lv.id, star, seededRandom(7))!;
        const g = createGame({ seed: "t", playerIds: t.seats.map((s) => s.profile_id), config: t.config });
        expect(g.seats).toHaveLength(lv.opponents.length + 1);
      }
    }
  });
});

describe("your own picture (a signed-in player)", () => {
  test("an uploaded photo is worn as given", () => {
    const t = journeyTable(1, 1, seededRandom(3), { youAvatar: "upload:abc/def" })!;
    expect(t.seats[0].avatar).toBe("upload:abc/def");
    expect(t.seats[0].display_name).toBe("You");
  });
  test("your own character is worn even when an opponent wears the same one (the names differ)", () => {
    const first = journeyTable(1, 1, seededRandom(3))!;
    const worn = first.seats[1].avatar; // an opponent of level 1
    const t = journeyTable(1, 1, seededRandom(3), { youAvatar: worn })!;
    expect(t.seats[0].avatar).toBe(worn);
    expect(t.seats.filter((s) => s.avatar === worn)).toHaveLength(2);
    expect(t.seats[0].display_name).toBe("You");
  });

  describe("brought power-ups (DEV-1165)", () => {
    const some = { blockers: 1, draws: 2, startJokers: 1 };

    test("defaults to nothing brought", () => {
      expect(journeyTable(5, 1, seededRandom(1))!.brought).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
    });

    test("carries what was brought where power-ups are allowed", () => {
      expect(journeyTable(5, 2, seededRandom(1), { brought: some })!.brought).toEqual(some);
      expect(journeyTable(5, 1, seededRandom(1), { brought: some })!.brought).toEqual({ ...some, startJokers: 0 });
    });

    test("brings nothing at level 5 star 3", () => {
      expect(journeyTable(5, 3, seededRandom(1), { brought: some })!.brought).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
    });

    test("no Starting Joker on a level whose deck has no jokers", () => {
      const t = journeyTable(1, 1, seededRandom(1), { brought: { blockers: 1, draws: 0, startJokers: 1 } })!;
      expect(t.brought).toEqual({ blockers: 1, draws: 0, startJokers: 0 });
    });
  });
});
