import { describe, expect, test } from "vitest";
import { AVATARS, isRenderableAvatarKey } from "@/lib/avatars";
import { customRulesetProblem } from "@/lib/game/config";
import { rulesetProblem } from "@/engine";
import { LEVELS, LEVEL_COUNT, STAND_IN_AVATAR, levelById } from "../levels";

const KEYS = { has: (k: string) => isRenderableAvatarKey(k) };

describe("the eleven levels", () => {
  test("there are eleven, ids 1 to 11 in order", () => {
    expect(LEVELS).toHaveLength(LEVEL_COUNT);
    expect(LEVELS.map((l) => l.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  test("titles and themes follow the spec table", () => {
    expect(LEVELS.map((l) => l.title)).toEqual([
      "Grandma's Kitchen",
      "Festival Field",
      "Harbour Tavern",
      "Basement LAN Party",
      "Disco Inferno",
      "Zen Monastery",
      "Space Station",
      "Casino Back Room",
      "Haunted Mansion",
      "Town Hall",
      "The Golden Throne",
    ]);
    expect(new Set(LEVELS.map((l) => l.themeId)).size).toBe(11);
  });

  test("bosses: Glitter, Harambe, Card Shark, The Reaper, The Jester, Lord Shithead", () => {
    expect(LEVELS.filter((l) => l.boss).map((l) => [l.id, l.boss])).toEqual([
      [5, "Glitter"],
      [6, "Harambe"],
      [8, "Card Shark"],
      [9, "The Reaper"],
      [10, "The Jester"],
      [11, "Lord Shithead"],
    ]);
  });

  test("three opponents on a road level, the boss alone at a boss level (DEV-1002), on existing avatar keys, never the same picture twice", () => {
    for (const l of LEVELS) {
      const n = l.boss ? 1 : 3;
      expect(l.opponents).toHaveLength(n);
      if (l.boss) expect(l.opponents[0].name).toBe(l.boss);
      for (const o of l.opponents) expect(KEYS.has(o.avatar)).toBe(true);
      expect(new Set(l.opponents.map((o) => o.avatar)).size).toBe(n);
      expect(new Set(l.opponents.map((o) => o.id)).size).toBe(n);
    }
  });

  test("a real character plays under its own AVATARS name", () => {
    const names = new Map(AVATARS.map((a) => [a.key as string, a.name]));
    for (const o of LEVELS.flatMap((l) => l.opponents)) {
      if (names.has(o.id)) expect(o.name).toBe(names.get(o.id));
    }
    expect(levelById(1)!.opponents.map((o) => o.name)).toEqual(["Grandma", "Marnie", "Friendly Stranger"]);
    expect(levelById(2)!.opponents.map((o) => o.name)).toEqual(["Old Hippie", "Glitter", "Tweaker"]);
  });

  test("every character that is not a picture of its own wears a stand-in from ONE mapping", () => {
    const standIns = LEVELS.flatMap((l) => l.opponents).filter((o) => !names().has(o.id));
    expect(standIns.length).toBeGreaterThan(0);
    for (const o of standIns) expect(STAND_IN_AVATAR[o.id]).toBe(o.avatar);
    for (const key of Object.values(STAND_IN_AVATAR)) expect(KEYS.has(key)).toBe(true);
  });

  test("DEV-595: the bots wear their own pictures, not another character's", () => {
    expect(STAND_IN_AVATAR).toEqual({
      "r2-p2": "r2p2",
      "commander-cosmo": "cosmo",
      "disco-dancer-1": "dancer1",
      "disco-dancer-2": "dancer2",
      "card-shark": "cardshark",
      "the-reaper": "reaper",
      "lord-shithead": "lordshithead",
      "the-jester": "jester",
      "incognito-king": "incognito",
      grandma: "grandma",
    });
    // no bot borrows a picture that another bot id already wears
    expect(new Set(Object.values(STAND_IN_AVATAR)).size).toBe(Object.keys(STAND_IN_AVATAR).length);
  });

  test("one intro and one outro line each: short, no emoji", () => {
    const emoji = /\p{Extended_Pictographic}/u;
    for (const l of LEVELS) {
      for (const line of [l.intro, l.outro]) {
        expect(line.speaker.length).toBeGreaterThan(0);
        expect(line.text.length).toBeGreaterThan(10);
        expect(line.text.length).toBeLessThanOrEqual(120);
        expect(emoji.test(line.text)).toBe(false);
      }
    }
  });

  test("every base ruleset is valid: one power per rank, a legal joker count, no turn timer", () => {
    for (const l of LEVELS) {
      expect(customRulesetProblem({ powers: l.base.powers, jokers: l.base.jokers })).toBeNull();
      expect(rulesetProblem(l.base.powers, l.base.jokers)).toBeNull();
      expect(l.base.deckCount).toBe(1);
      expect(l.base.timers.turnMs).toBe(0);
      expect(l.base.timers.jokerMs).toBeGreaterThan(0);
      expect(l.base.timers.slapMs).toBeGreaterThan(0);
      expect(l.base.timers.nominationMs).toBeGreaterThan(0);
    }
  });

  test("the rules follow the spec table", () => {
    const p = (id: number) => levelById(id)!.base;
    expect(p(1).powers).toEqual({ reset: "2", mirror: "5", under: "7", burn: "10" });
    expect(p(1).jokers).toBe(0);
    expect(p(2).powers).toMatchObject({ skip: "8" });
    expect(p(3).jokers).toBe(2);
    expect(p(4).powers).toMatchObject({ mirror: "6" });
    expect(p(6).powers).toMatchObject({ burn: "9" });
    for (const id of [5, 7, 8, 9, 10, 11]) {
      expect(p(id).powers).toMatchObject({ skip: "8", reverse: "Q", nominate: "A" });
    }
    expect(p(8).jokers).toBe(4);
    expect(p(9).prison.reverseOnDoubles).toBe(true);
    expect(p(9).jokers).toBe(4);
    expect(p(10).jokers).toBe(6);
    expect(p(11).jokers).toBe(6);
    expect(p(11).prison.tenOnLow).toBe(true);
    // no star-1 base has the star 2 / 3 house rules on
    for (const l of LEVELS) {
      expect(l.base.prison.tableLock).toBe(false);
      expect(l.base.prison.noSafetyNet).toBe(false);
    }
  });

  test("DEV-822: the Town Hall Jester is level 10 (6 jokers, Advanced), the king is level 11", () => {
    const jester = levelById(10)!;
    expect(jester.title).toBe("Town Hall");
    expect(jester.themeId).toBe("town-hall");
    expect(jester.boss).toBe("The Jester");
    expect(jester.base.jokers).toBe(6);
    expect(jester.base.powers).toMatchObject({ skip: "8", reverse: "Q", nominate: "A" });
    expect(jester.opponents).toHaveLength(1);
    expect(jester.opponents[0]).toMatchObject({ id: "the-jester", name: "The Jester", avatar: "jester" });
    expect(levelById(11)!.boss).toBe("Lord Shithead");
    expect(levelById(11)!.opponents[0].id).toBe("lord-shithead");
  });

  test("levelById", () => {
    expect(levelById(7)!.title).toBe("Space Station");
    expect(levelById(0)).toBeNull();
    expect(levelById(12)).toBeNull();
  });
});

function names(): Set<string> {
  return new Set(AVATARS.map((a) => a.key as string));
}
