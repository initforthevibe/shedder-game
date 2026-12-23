import { describe, expect, it } from "vitest";
import type { GameEvent } from "@/engine/types";
import { EMOTES } from "@/lib/chat/emotes";
import { BURN_MOMENT_MS } from "@/components/table/moments/burnMoment";
import {
  BOT_EMOTE,
  BOT_EMOTE_SETS,
  admit,
  idleReactions,
  mayReact,
  newBotEmoteMemory,
  reactionsForBatch,
  type BotEmote,
  type BotSeat,
} from "../botEmotes";
import { BOT_TALKATIVENESS, PRACTICE_BOT_ROSTER, talkativenessOf } from "../practiceBots";
import { SEAT_REACTION_MS } from "../seatReaction";

const bots: BotSeat[] = [
  { seat: 1, id: "bot-1", talkativeness: 1 },
  { seat: 2, id: "bot-2", talkativeness: 1 },
  { seat: 3, id: "bot-3", talkativeness: 1 },
];

/** A random source that yields the given numbers in order, then 0.5. */
const seq = (...n: number[]) => {
  let i = 0;
  return () => (i < n.length ? n[i++] : 0.5);
};
const always = (v: number) => () => v;

const card = { id: "c", rank: "5", suit: "H" } as never;

describe("emote sets", () => {
  it("only name emotes that exist in the catalogue", () => {
    const keys = new Set<string>(EMOTES.map((e) => e.key));
    for (const set of Object.values(BOT_EMOTE_SETS)) {
      expect(set.length).toBeGreaterThan(0);
      for (const k of set) expect(keys.has(k)).toBe(true);
    }
  });

  it("gives every roster character a sane talkativeness", () => {
    for (const b of PRACTICE_BOT_ROSTER) {
      const t = talkativenessOf(b.avatar);
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThanOrEqual(2);
    }
    for (const k of Object.keys(BOT_TALKATIVENESS)) {
      expect(PRACTICE_BOT_ROSTER.some((b) => b.avatar === k)).toBe(true);
    }
  });
});

describe("reactionsForBatch", () => {
  const ate: GameEvent[] = [{ type: "PICKED_UP", seat: 1, count: 6 }];

  it("fires below the chance and stays quiet at it", () => {
    // roll, then emote pick, then delay
    expect(reactionsForBatch(ate, bots, 0, seq(BOT_EMOTE.chance.eat - 0.01))).toHaveLength(1);
    expect(reactionsForBatch(ate, bots, 0, seq(BOT_EMOTE.chance.eat))).toHaveLength(0);
  });

  it("uses an emote from the eat set and a delay inside the range", () => {
    const [r] = reactionsForBatch(ate, bots, 0, always(0.1));
    expect(BOT_EMOTE_SETS.eat).toContain(r.emote);
    expect(r.trigger).toBe("eat");
    expect(r.seat).toBe(1);
    expect(r.delayMs).toBeGreaterThanOrEqual(BOT_EMOTE.delayMs.min);
    expect(r.delayMs).toBeLessThanOrEqual(BOT_EMOTE.delayMs.max);
  });

  it("covers a wrong card and a failed blind flip as eating", () => {
    expect(reactionsForBatch([{ type: "MISPLAY_EATEN", seat: 2, rank: "5", count: 5 }], bots, 0, always(0.1))[0].trigger).toBe("eat");
    expect(reactionsForBatch([{ type: "BLIND_FLIP_FAILED", seat: 3, card }], bots, 0, always(0.1))[0].trigger).toBe("eat");
  });

  it("scales the chance down for a tiny pile", () => {
    const small: GameEvent[] = [{ type: "PICKED_UP", seat: 1, count: 2 }];
    const edge = BOT_EMOTE.chance.eat * BOT_EMOTE.smallPileFactor;
    expect(reactionsForBatch(small, bots, 0, seq(edge - 0.01))).toHaveLength(1);
    expect(reactionsForBatch(small, bots, 0, seq(edge + 0.01))).toHaveLength(0);
  });

  it("a joker hit beats the eat of the same batch for that bot", () => {
    const hit: GameEvent[] = [
      { type: "JOKER_EATEN", victimSeat: 1, count: 8 },
      { type: "PICKED_UP", seat: 1, count: 8 },
    ];
    const r = reactionsForBatch(hit, bots, 0, always(0.1));
    expect(r).toHaveLength(1);
    expect(r[0].trigger).toBe("jokerHit");
    expect(BOT_EMOTE_SETS.jokerHit).toContain(r[0].emote);
  });

  it("reacts to being the target of a joker and to throwing one", () => {
    const thrown: GameEvent[] = [{ type: "JOKER_THROWN", bySeat: 1, targetSeat: 2 }];
    const r = reactionsForBatch(thrown, bots, 0, always(0.1));
    expect(r.map((x) => [x.seat, x.trigger]).sort()).toEqual([[1, "jokerThrow"], [2, "jokerHit"]]);
    expect(reactionsForBatch([{ type: "JOKER_COUNTERED", bySeat: 3 }], bots, 0, always(0.1))[0].trigger).toBe("jokerThrow");
  });

  it("reacts to a nomination of a bot but not of the human", () => {
    expect(reactionsForBatch([{ type: "NOMINATED", bySeat: 0, targetSeat: 2 }], bots, 0, always(0.1))[0].trigger).toBe("nominated");
    expect(reactionsForBatch([{ type: "NOMINATED", bySeat: 1, targetSeat: 0 }], bots, 0, always(0.9))).toHaveLength(0);
  });

  it("waits out the burn moment before a bot that burned reacts", () => {
    const [r] = reactionsForBatch([{ type: "PILE_BURNED", bySeat: 3 }], bots, 0, always(0.1));
    expect(r.trigger).toBe("burn");
    expect(r.delayMs).toBeGreaterThanOrEqual(BURN_MOMENT_MS + BOT_EMOTE.delayMs.min);
  });

  it("a bot going out is happy", () => {
    const [r] = reactionsForBatch([{ type: "PLAYER_OUT", seat: 2, position: 1 }], bots, 0, always(0.1));
    expect(r.trigger).toBe("out");
    expect(BOT_EMOTE_SETS.out).toContain(r.emote);
  });

  it("teases when the human eats the pile, with one bot only", () => {
    const r = reactionsForBatch([{ type: "PICKED_UP", seat: 0, count: 7 }], bots, 0, always(0.1));
    expect(r).toHaveLength(1);
    expect(r[0].trigger).toBe("tease");
    expect(reactionsForBatch([{ type: "PICKED_UP", seat: 0, count: 7 }], bots, 0, always(0.3))).toHaveLength(0);
  });

  it("does not tease with a bot that already has its own wish and ignores the human's own events", () => {
    expect(reactionsForBatch([{ type: "PLAYED", seat: 1, cards: [card] }], bots, 0, always(0))).toHaveLength(0);
    expect(reactionsForBatch([], bots, 0, always(0))).toHaveLength(0);
  });

  it("a talkative bot has the better chance and nothing is certain", () => {
    const chatty: BotSeat[] = [{ seat: 1, id: "bot-1", talkativeness: 1.4 }];
    const quiet: BotSeat[] = [{ seat: 1, id: "bot-1", talkativeness: 0.5 }];
    const roll = 0.8;
    expect(reactionsForBatch(ate, chatty, 0, seq(roll))).toHaveLength(1);
    expect(reactionsForBatch(ate, quiet, 0, seq(roll - 0.5))).toHaveLength(1);
    expect(reactionsForBatch(ate, quiet, 0, seq(0.36))).toHaveLength(0);
    expect(reactionsForBatch(ate, chatty, 0, seq(0.96))).toHaveLength(0);
  });
});

describe("admit (guard rails)", () => {
  const w = (id: string, delayMs = 500): BotEmote => ({ id, seat: 1, emote: "laughing", trigger: "eat", delayMs });
  const fresh = () => newBotEmoteMemory(bots, 0, always(0.5));

  it("admits the first reaction", () => {
    expect(admit([w("bot-1")], fresh(), 1000).shown).toHaveLength(1);
  });

  it("keeps a bot quiet for its cooldown", () => {
    const first = admit([w("bot-1")], fresh(), 1000);
    expect(admit([w("bot-1")], first.memory, 1000 + 5000).shown).toHaveLength(0);
    expect(admit([w("bot-1")], first.memory, 1000 + BOT_EMOTE.botCooldownMs + 600).shown).toHaveLength(1);
  });

  it("starts at most one reaction per minGapMs", () => {
    const first = admit([w("bot-1")], fresh(), 1000);
    expect(admit([w("bot-2")], first.memory, 1000).shown).toHaveLength(0);
    expect(admit([w("bot-2", 500 + BOT_EMOTE.minGapMs)], first.memory, 1000).shown).toHaveLength(1);
  });

  it("admits one wish per gap inside a single call", () => {
    const { shown } = admit([w("bot-1", 500), w("bot-2", 600)], fresh(), 0);
    expect(shown.map((s) => s.id)).toEqual(["bot-1"]);
  });

  it("never has more than maxVisible on screen at once", () => {
    let mem = fresh();
    const starts: number[] = [];
    let t = 0;
    const ids = ["bot-1", "bot-2", "bot-3"];
    for (let i = 0; i < 60; i++) {
      t += 700;
      const res = admit([w(ids[i % 3], 400)], mem, t);
      mem = res.memory;
      if (res.shown.length) starts.push(t + 400);
    }
    for (const s of starts) {
      const visible = starts.filter((x) => x <= s && x > s - SEAT_REACTION_MS).length;
      expect(visible).toBeLessThanOrEqual(BOT_EMOTE.maxVisible);
    }
    expect(starts.length).toBeGreaterThan(2);
  });

  it("forgets old reactions so memory stays small", () => {
    const first = admit([w("bot-1")], fresh(), 0);
    const later = admit([], first.memory, 100000);
    expect(later.memory.fires).toHaveLength(0);
  });
});

describe("mayReact", () => {
  const ok = { phase: "turn", showdown: false, burn: false, holding: false };
  it("allows reactions in a plain game", () => {
    expect(mayReact(ok)).toBe(true);
    expect(mayReact({ ...ok, phase: "swap" })).toBe(true);
  });
  it("blocks a showdown, a burn moment, a held view, game over and no view", () => {
    expect(mayReact({ ...ok, showdown: true })).toBe(false);
    expect(mayReact({ ...ok, burn: true })).toBe(false);
    expect(mayReact({ ...ok, holding: true })).toBe(false);
    expect(mayReact({ ...ok, phase: "finished" })).toBe(false);
    expect(mayReact({ ...ok, phase: null })).toBe(false);
  });
});

describe("idleReactions", () => {
  const base = { bots, rand: always(0.1), phase: "turn", activeSeat: 1, humanSeat: 0, interruptOpen: false } as const;

  it("schedules the first idle line 25 to 60 seconds out, sooner for a talker", () => {
    const m = newBotEmoteMemory(
      [{ seat: 1, id: "a", talkativeness: 1 }, { seat: 2, id: "b", talkativeness: 2 }],
      0,
      always(0),
    );
    expect(m.nextIdleAt.a).toBe(BOT_EMOTE.idleIntervalMs.min);
    expect(m.nextIdleAt.b).toBe(BOT_EMOTE.idleIntervalMs.min / 2);
    const late = newBotEmoteMemory(bots, 0, always(1));
    expect(late.nextIdleAt["bot-1"]).toBe(BOT_EMOTE.idleIntervalMs.max);
  });

  it("is quiet before a bot is due", () => {
    const memory = newBotEmoteMemory(bots, 0, always(0.5));
    expect(idleReactions({ ...base, memory, now: 1000 }).wishes).toHaveLength(0);
  });

  it("speaks on its own turn once due, from the idle set, and reschedules", () => {
    const memory = newBotEmoteMemory(bots, 0, always(0.5));
    const now = BOT_EMOTE.idleIntervalMs.max + 1;
    const res = idleReactions({ ...base, memory, now });
    expect(res.wishes.map((x) => x.id)).toEqual(["bot-1"]);
    expect(BOT_EMOTE_SETS.idle).toContain(res.wishes[0].emote);
    expect(res.wishes[0].delayMs).toBeLessThanOrEqual(BOT_EMOTE.idleDelayMs.max);
    expect(res.memory.nextIdleAt["bot-1"]).toBeGreaterThan(now + BOT_EMOTE.idleIntervalMs.min - 1);
    expect(idleReactions({ ...base, memory: res.memory, now: now + 1000 }).wishes).toHaveLength(0);
  });

  it("every due bot may speak on the human's turn, and waits when it is another bot's turn", () => {
    const memory = newBotEmoteMemory(bots, 0, always(0.5));
    const now = BOT_EMOTE.idleIntervalMs.max + 1;
    expect(idleReactions({ ...base, memory, now, activeSeat: 0 }).wishes).toHaveLength(3);
    const other = idleReactions({ ...base, memory, now, activeSeat: 2 });
    expect(other.wishes.map((x) => x.id)).toEqual(["bot-2"]);
    expect(other.memory.nextIdleAt["bot-1"]).toBe(memory.nextIdleAt["bot-1"]);
  });

  it("stays silent outside the plain turn phase and during an interrupt", () => {
    const memory = newBotEmoteMemory(bots, 0, always(0.5));
    const now = BOT_EMOTE.idleIntervalMs.max + 1;
    expect(idleReactions({ ...base, memory, now, phase: "swap" }).wishes).toHaveLength(0);
    expect(idleReactions({ ...base, memory, now, phase: "finished" }).wishes).toHaveLength(0);
    expect(idleReactions({ ...base, memory, now, interruptOpen: true }).wishes).toHaveLength(0);
  });

  it("keeps to about one emote per bot per interval over a long game", () => {
    let memory = newBotEmoteMemory(bots, 0, () => Math.random());
    let said = 0;
    for (let t = 0; t <= 600_000; t += BOT_EMOTE.idleCheckMs) {
      const res = idleReactions({ ...base, rand: always(0.1), memory, now: t, activeSeat: 0 });
      memory = res.memory;
      said += res.wishes.length;
    }
    // 10 minutes, 3 bots, one per 25 s at the very most
    expect(said).toBeLessThanOrEqual(3 * (600 / 25 + 1));
    expect(said).toBeGreaterThan(3);
  });
});
