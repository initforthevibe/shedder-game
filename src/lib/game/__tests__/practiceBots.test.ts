import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRACTICE_OPPONENTS,
  PRACTICE_OPPONENT_OPTIONS,
  practiceBotIds,
  PRACTICE_BOT_IDS,
  PRACTICE_BOT_ROSTER,
  PRACTICE_YOU_ID,
  drawPracticeTable,
} from "../practiceBots";
import { STARTER_AVATARS, MASCOT_KEY, isAvatarKey, isLockedAvatarKey, withMascot } from "@/lib/avatars";

const seeded = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

const FIXED: Record<string, string> = Object.fromEntries(
  PRACTICE_BOT_ROSTER.map((b) => [b.name, b.avatar]),
);

function bots(table: ReturnType<typeof drawPracticeTable>) {
  return table.slice(1);
}

describe("PRACTICE_BOT_ROSTER", () => {
  it("is every character, under its own name in its own picture", () => {
    expect(PRACTICE_BOT_ROSTER).toEqual(STARTER_AVATARS.map((a) => ({ name: a.name, avatar: a.key })));
    // DEV-595: a locked character (monthly, legendary, mythic) is never a practice bot
    for (const b of PRACTICE_BOT_ROSTER) expect(isLockedAvatarKey(b.avatar)).toBe(false);
    expect(PRACTICE_BOT_ROSTER).toHaveLength(13);
    expect(FIXED["Gobble Gobble"]).toBe("chicken");
    expect(FIXED["Old fart"]).toBe("oldman");
    expect(FIXED["Ribbit"]).toBe("frog");
  });
});

describe("drawPracticeTable", () => {
  it("seats you first, then three distinct bots on the stable ids bot-1..3", () => {
    for (let n = 1; n < 200; n++) {
      const t = drawPracticeTable(seeded(n));
      expect(t.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, ...PRACTICE_BOT_IDS]);
      expect(t[0].display_name).toBe("You");
      const names = bots(t).map((s) => s.display_name);
      expect(new Set(names).size).toBe(3);
      for (const name of names) expect(name in FIXED).toBe(true);
    }
  });

  it("gives four different pickable pictures, each bot in its own, never the one you wear", () => {
    for (let n = 1; n < 300; n++) {
      const t = drawPracticeTable(seeded(n));
      expect(new Set(t.map((s) => s.avatar)).size).toBe(4);
      for (const s of t) {
        expect(isAvatarKey(s.avatar)).toBe(true);
        expect(s.avatar).not.toBe(MASCOT_KEY);
      }
      for (const s of bots(t)) {
        expect(s.avatar).toBe(FIXED[s.display_name]);
        expect(s.avatar).not.toBe(t[0].avatar);
      }
    }
  });

  it("reaches every character as a bot, roughly evenly, in every seat", () => {
    const counts = new Map<string, number>();
    const seatsOf = new Map<string, Set<string>>();
    const N = 6000;
    const rand = seeded(42);
    for (let i = 0; i < N; i++) {
      const t = drawPracticeTable(rand);
      bots(t).forEach((s) => {
        counts.set(s.display_name, (counts.get(s.display_name) ?? 0) + 1);
        if (!seatsOf.has(s.display_name)) seatsOf.set(s.display_name, new Set());
        seatsOf.get(s.display_name)!.add(s.profile_id);
      });
    }
    expect(counts.size).toBe(STARTER_AVATARS.length);
    const even = (N * 3) / STARTER_AVATARS.length;
    for (const c of counts.values()) {
      expect(c).toBeGreaterThan(even * 0.8);
      expect(c).toBeLessThan(even * 1.2);
    }
    for (const seats of seatsOf.values()) expect([...seats].sort()).toEqual([...PRACTICE_BOT_IDS]);
  });

  it("is deterministic with a seeded source", () => {
    expect(drawPracticeTable(seeded(7))).toEqual(drawPracticeTable(seeded(7)));
    const differs = [1, 2, 3, 4, 5, 6].some(
      (n) => JSON.stringify(drawPracticeTable(seeded(n))) !== JSON.stringify(drawPracticeTable(seeded(n + 100))),
    );
    expect(differs).toBe(true);
  });

  it("works with Math.random (no source passed)", () => {
    const t = drawPracticeTable();
    expect(t).toHaveLength(4);
    expect(new Set(t.map((s) => s.avatar)).size).toBe(4);
  });

  describe("play again (a previous table)", () => {
    it("keeps your seat and picture and draws a fresh three when nobody is kept", () => {
      const seen = new Set<string>();
      for (let n = 1; n < 60; n++) {
        const prev = drawPracticeTable(seeded(n));
        const next = drawPracticeTable(seeded(n + 1000), { previous: prev, keep: [] });
        expect(next[0]).toEqual(prev[0]);
        expect(new Set(next.map((s) => s.avatar)).size).toBe(4);
        seen.add(bots(next).map((s) => s.display_name).sort().join("|"));
      }
      expect(seen.size).toBeGreaterThan(5);
    });

    it("keeps a bot the next round needs (last round's shithead) in its seat with its picture", () => {
      for (let n = 1; n < 200; n++) {
        const prev = drawPracticeTable(seeded(n));
        const loser = PRACTICE_BOT_IDS[n % 3];
        const next = drawPracticeTable(seeded(n + 500), { previous: prev, keep: [loser, "you"] });
        const before = prev.find((s) => s.profile_id === loser)!;
        const after = next.find((s) => s.profile_id === loser)!;
        expect(after).toEqual(before);
        expect(next.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, ...PRACTICE_BOT_IDS]);
        expect(new Set(bots(next).map((s) => s.display_name)).size).toBe(3);
        expect(new Set(next.map((s) => s.avatar)).size).toBe(4);
        for (const s of bots(next)) expect(s.avatar).toBe(FIXED[s.display_name]);
      }
    });

    it("keeps two bots (tax winner and shithead) and fills the third seat", () => {
      const prev = drawPracticeTable(seeded(9));
      const next = drawPracticeTable(seeded(10), { previous: prev, keep: ["bot-1", "bot-3"] });
      expect(next[1]).toEqual(prev[1]);
      expect(next[3]).toEqual(prev[3]);
      expect([prev[1].display_name, prev[3].display_name]).not.toContain(next[2].display_name);
    });

    it("the mascot lands on the kept loser, whoever that bot is", () => {
      for (let n = 1; n < 100; n++) {
        const prev = drawPracticeTable(seeded(n));
        const loser = PRACTICE_BOT_IDS[n % 3];
        const next = drawPracticeTable(seeded(n + 7), { previous: prev, keep: [loser] });
        const shown = withMascot(next.map((s): { profile_id: string; display_name: string; avatar: string } => s), loser);
        const name = prev.find((s) => s.profile_id === loser)!.display_name;
        expect(shown.find((s) => s.display_name === name)!.avatar).toBe(MASCOT_KEY);
        expect(shown.filter((s) => s.avatar === MASCOT_KEY)).toHaveLength(1);
      }
    });

    it("ignores keep ids that are not seats", () => {
      const prev = drawPracticeTable(seeded(3));
      const next = drawPracticeTable(seeded(4), { previous: prev, keep: ["nobody", ""] });
      expect(next).toHaveLength(4);
      expect(next[0]).toEqual(prev[0]);
    });
  });

  it("has enough characters for you and three bots", () => {
    expect(STARTER_AVATARS.length).toBeGreaterThanOrEqual(4);
  });

  it("seats a signed-in player under their own picture and keeps it on Play again", () => {
    const own = "upload:11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222";
    const first = drawPracticeTable(Math.random, undefined, { you: own });
    expect(first[0]).toMatchObject({ profile_id: "you", avatar: own });
    const again = drawPracticeTable(Math.random, { previous: first, keep: [] }, { you: "goose" });
    expect(again[0].avatar).toBe(own);
  });

  it("never gives a bot the character the signed-in player wears", () => {
    for (let i = 0; i < 50; i++) {
      const t = drawPracticeTable(Math.random, undefined, { you: "gorilla" });
      expect(t.slice(1).some((s) => s.avatar === "gorilla")).toBe(false);
    }
  });

  it("draws a random character when signed out", () => {
    expect(drawPracticeTable(Math.random, undefined, { you: null })[0].avatar).toBeTruthy();
  });
});

describe("drawPracticeTable opponents (DEV-1257)", () => {
  it("seats exactly the picked number of bots on bot-1..bot-n", () => {
    for (const n of PRACTICE_OPPONENT_OPTIONS) {
      for (let seed = 1; seed < 60; seed++) {
        const t = drawPracticeTable(seeded(seed), undefined, { opponents: n });
        expect(t.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, ...practiceBotIds(n)]);
        expect(new Set(t.map((s) => s.avatar)).size).toBe(n + 1);
      }
    }
  });

  it("defaults to three bots", () => {
    expect(DEFAULT_PRACTICE_OPPONENTS).toBe(3);
    expect(drawPracticeTable(seeded(7))).toHaveLength(4);
  });

  it("keeps the table's size on Play again, and keeps the asked-for bots", () => {
    for (const n of PRACTICE_OPPONENT_OPTIONS) {
      const first = drawPracticeTable(seeded(3), undefined, { opponents: n });
      const keep = first[n].profile_id;
      const next = drawPracticeTable(seeded(9), { previous: first, keep: [keep] });
      expect(next).toHaveLength(n + 1);
      expect(next[0]).toEqual(first[0]);
      expect(next.find((s) => s.profile_id === keep)).toEqual(first[n]);
    }
  });

  it("never keeps a seat the smaller table does not have", () => {
    const two = drawPracticeTable(seeded(4), undefined, { opponents: 2 });
    const next = drawPracticeTable(seeded(5), { previous: two, keep: ["bot-3"] });
    expect(next.map((s) => s.profile_id)).toEqual([PRACTICE_YOU_ID, "bot-1", "bot-2"]);
  });
});
