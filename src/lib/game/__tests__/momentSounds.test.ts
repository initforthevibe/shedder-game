import { describe, expect, test } from "vitest";
import {
  CRICKET_WARN_MS,
  MOMENT_SOUND_URLS,
  NOMINATE_TRIM,
  SOUND_RANK,
  WOW_TRIM,
  SLAM_OUTCOME_DELAY_MS,
  SLAM_TRIM,
  TAP_MAX,
  TAP_SPACING_MS,
  remainingDelayMs,
  showdownPayoff,
  cricketDelayMs,
  pickBatchSound,
  tapCount,
  trimPlan,
  type BatchSoundInput,
} from "../momentSounds";

const none: BatchSoundInput = {
  showdown: false,
  party: false,
  shithead: false,
  misplay: null,
  slap: null,
  pickup: null,
  jokerThrown: false,
  jokerCountered: false,
  burn: false,
  nominate: false,
  flip: null,
  flipFailed: null,
  slapWindow: false,
  turnStolen: false,
  skipped: false,
  reversed: false,
  timedOut: false,
  tax: false,
  gameStarted: false,
  lastCard: false,
};
const pick = (o: Partial<BatchSoundInput>) => pickBatchSound({ ...none, ...o });

describe("files", () => {
  test("same-origin mp3 paths, no ding", () => {
    expect(Object.keys(MOMENT_SOUND_URLS).sort()).toEqual(["boom", "buzzer", "click", "coins", "correct", "cricket", "duck", "eagle", "faaah", "knock", "nominate", "rewind", "scratch", "shuffle", "slam", "slapBell", "slapPenalty", "swiper", "tap", "turnStart", "wow"]);
    for (const url of Object.values(MOMENT_SOUND_URLS)) {
      expect(url).toMatch(/^\/sounds\/[a-z-]+\.mp3$/);
    }
  });
});

describe("pickBatchSound: the event sounds (DEV-833)", () => {
  test("each event plays its own sound", () => {
    expect(pick({ slapWindow: true })).toBe("slapBell");
    expect(pick({ turnStolen: true })).toBe("eagle");
    expect(pick({ skipped: true })).toBe("scratch");
    expect(pick({ reversed: true })).toBe("rewind");
    expect(pick({ timedOut: true })).toBe("buzzer");
    expect(pick({ tax: true })).toBe("coins");
    expect(pick({ gameStarted: true })).toBe("shuffle");
    expect(pick({ slap: "other" })).toBe("slapPenalty");
  });
  test("your own slap penalty and your own timeout stay faaah", () => {
    expect(pick({ slap: "mine" })).toBe("faaah");
    expect(pick({ timedOut: true, pickup: "mine" })).toBe("faaah");
  });
  test("others hear the buzzer instead of the swiper when a clock ran out", () => {
    expect(pick({ timedOut: true, pickup: "other" })).toBe("buzzer");
  });
  test("a steal that burns plays the eagle, not the wow", () => {
    expect(pick({ turnStolen: true, burn: true })).toBe("eagle");
  });
  test("the game start shuffle is the quietest", () => {
    expect(pick({ gameStarted: true, burn: true })).toBe("wow");
  });
  test("a last-card showdown silences them all", () => {
    expect(pick({ turnStolen: true, skipped: true, showdown: true })).toBeNull();
  });
});

describe("pickBatchSound", () => {
  test("nothing in the batch: no sound", () => {
    expect(pick({})).toBeNull();
  });
  test("someone else takes the pile: the quiet swiper", () => {
    expect(pick({ pickup: "other" })).toBe("swiper");
  });
  test("you take the pile yourself: faaah (a pick-up, a joker eaten, a failed flip), never swiper or wow", () => {
    expect(pick({ pickup: "mine" })).toBe("faaah");
    expect(pick({ pickup: "mine", burn: true })).toBe("faaah");
    expect(pick({ pickup: "mine", nominate: true })).toBe("faaah");
  });
  test("your own last-card showdown keeps its own sounds", () => {
    expect(pick({ pickup: "mine", showdown: true })).toBeNull();
  });
  test("a joker stand-off that ends in eating (jokers burn, victim eats): swiper, never wow", () => {
    expect(pick({ burn: true, pickup: "other" })).toBe("swiper");
  });
  test("a burn is wow", () => {
    expect(pick({ burn: true })).toBe("wow");
  });
  test("a joker thrown is boom, for everyone", () => {
    expect(pick({ jokerThrown: true })).toBe("boom");
  });
  test("a joker countered back is faaah, for everyone (countered player, counterer and watcher alike)", () => {
    // The batch has no per-viewer part for a counter, so every device gets the same answer.
    expect(pick({ jokerCountered: true })).toBe("faaah");
    expect(pick({ jokerCountered: true, pickup: "other" })).toBe("faaah");
    // A throw and its counter merged in one batch: the counter is the later event, faaah.
    expect(pick({ jokerThrown: true, jokerCountered: true })).toBe("faaah");
  });
  test("a wrong play: faaah for the one who made it, nothing for a watcher", () => {
    expect(pick({ misplay: "mine", pickup: "other" })).toBe("faaah");
    expect(pick({ misplay: "other" })).toBeNull();
    // A watcher sees the other player take the pile: the quiet swiper, not faaah.
    expect(pick({ misplay: "other", pickup: "other" })).toBe("swiper");
  });
  test("a slap penalty: faaah for the penalised player, the slide whistle for the others", () => {
    expect(pick({ slap: "mine" })).toBe("faaah");
    expect(pick({ slap: "other" })).toBe("slapPenalty");
  });
  test("boom plays for a joker and for nothing else", () => {
    expect(pick({ jokerThrown: true })).toBe("boom");
    for (const o of [{ misplay: "other" }, { slap: "other" }, { pickup: "other" }, { burn: true }, { nominate: true }] as const) {
      expect(pick(o)).not.toBe("boom");
    }
  });
  test("a misplay that also picks up plays faaah, not boom", () => {
    expect(pick({ misplay: "mine", pickup: "other" })).toBe("faaah");
  });
  test("priority: faaah over boom (joker) over nominate over swiper over wow", () => {
    expect(pick({ slap: "mine", jokerThrown: true, burn: true, pickup: "other" })).toBe("faaah");
    expect(pick({ jokerThrown: true, burn: true, pickup: "other" })).toBe("boom");
    expect(pick({ slap: "other", burn: true })).toBe("wow");
    expect(pick({ burn: true, pickup: "other" })).toBe("swiper");
  });
  test("a last-card showdown, the party blower or the shithead reveal silence every batch sound", () => {
    const all = { misplay: "mine", slap: "mine", pickup: "other", jokerThrown: true, burn: true } as const;
    expect(pick({ ...all, showdown: true })).toBeNull();
    expect(pick({ ...all, party: true })).toBeNull();
    expect(pick({ ...all, shithead: true })).toBeNull();
  });
  test("my own failed last-card flip plays only the wrong-card sound (the showdown)", () => {
    expect(pick({ showdown: true, pickup: "other" })).toBeNull();
  });
  test("the nomination plays nominate: over wow, under boom and faaah", () => {
    expect(pick({ nominate: true })).toBe("nominate");
    expect(pick({ nominate: true, burn: true, pickup: "other" })).toBe("nominate");
    expect(pick({ nominate: true, jokerThrown: true })).toBe("boom");
    expect(pick({ nominate: true, slap: "mine" })).toBe("faaah");
    expect(pick({ nominate: true, showdown: true })).toBeNull();
  });
  test("a valid mystery card (not the last) plays correct for everyone", () => {
    expect(pick({ flip: "mine" })).toBe("correct");
    expect(pick({ flip: "other" })).toBe("correct");
  });
  test("a last-card announcement plays the knock, above burn, skip and swiper but below faaah, boom, nominate and the eagle", () => {
    expect(pick({ lastCard: true })).toBe("knock");
    expect(pick({ lastCard: true, burn: true, skipped: true, reversed: true })).toBe("knock");
    expect(pick({ lastCard: true, flip: "mine" })).toBe("correct");
    expect(pick({ lastCard: true, jokerThrown: true })).toBe("boom");
    expect(pick({ lastCard: true, nominate: true })).toBe("nominate");
    expect(pick({ lastCard: true, turnStolen: true })).toBe("eagle");
    expect(pick({ lastCard: true, showdown: true })).toBeNull();
  });

  test("a mystery card that is not valid plays the duck toy for everyone, the flipper too (not faaah, not the swiper)", () => {
    expect(pick({ flipFailed: "mine", pickup: "mine" })).toBe("duck");
    expect(pick({ flipFailed: "other", pickup: "other" })).toBe("duck");
  });
  test("a last-card showdown keeps its own sounds, valid or not", () => {
    expect(pick({ flipFailed: "other", pickup: "other", showdown: true })).toBeNull();
    expect(pick({ flip: "other", showdown: true })).toBeNull();
  });
  test("a successful flip that burns the pile: the mystery sticker replaces the burn sticker, so no wow", () => {
    expect(pick({ flip: "mine", burn: true })).toBe("correct");
    expect(pick({ flip: "other", burn: true })).toBe("correct");
  });
  test("a flip never beats a higher sound, and the showdown (my last card) silences it", () => {
    expect(pick({ flip: "mine", jokerThrown: true })).toBe("boom");
    expect(pick({ flip: "mine", showdown: true })).toBeNull();
    expect(pick({ flip: "mine", party: true })).toBeNull();
  });
  test("never more than one answer", () => {
    expect(typeof pick({ misplay: "other", burn: true, pickup: "other", jokerThrown: true })).toBe("string");
  });
});

describe("trimPlan", () => {
  test("wow plays its first 1.5 s with a 150 ms fade-out", () => {
    expect(WOW_TRIM).toEqual({ playMs: 1500, fadeMs: 150 });
    const p = trimPlan(4200, WOW_TRIM);
    expect(p.playS).toBeCloseTo(1.5);
    expect(p.fadeStartS).toBeCloseTo(1.35);
    expect(p.fadeS).toBeCloseTo(0.15);
  });
  test("a file shorter than the trim plays whole and fades at its end", () => {
    const p = trimPlan(1000, WOW_TRIM);
    expect(p.playS).toBeCloseTo(1);
    expect(p.fadeStartS).toBeCloseTo(0.85);
  });
  test("no trim means the whole file and no fade", () => {
    expect(trimPlan(2000, null)).toEqual({ playS: 2, fadeStartS: 2, fadeS: 0 });
  });
  test("a broken duration plays nothing", () => {
    expect(trimPlan(Number.NaN, WOW_TRIM).playS).toBe(0);
  });
});

describe("cricketDelayMs (5 seconds left, once per turn)", () => {
  const turn = { turnMs: 30000, mine: true };
  test("only the player on the clock hears it", () => {
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 100000, mine: false })).toBeNull();
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 100000, mine: true })).toBe(25000);
  });
  test("a fresh turn waits until 5 s are left", () => {
    expect(CRICKET_WARN_MS).toBe(5000);
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 100000 })).toBe(25000);
  });
  test("a turn joined with more than 5 s left still plays at 5 s left", () => {
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 120000 })).toBe(5000);
  });
  test("a turn that starts (or is joined by reload or rejoin) with 5 s or less left: never", () => {
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 125000 })).toBeNull();
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 128000 })).toBeNull();
    expect(cricketDelayMs({ ...turn, deadline: 130000, nowMs: 131000 })).toBeNull();
  });
  test("a turn clock of 5 s or less starts at 5 s left: never", () => {
    expect(cricketDelayMs({ ...turn, turnMs: 5000, deadline: 105000, nowMs: 100000 })).toBeNull();
    expect(cricketDelayMs({ ...turn, turnMs: 3000, deadline: 103000, nowMs: 100000 })).toBeNull();
  });
  test("no deadline or no turn clock: never", () => {
    expect(cricketDelayMs({ ...turn, turnMs: 0, deadline: 130000, nowMs: 100000 })).toBeNull();
    expect(cricketDelayMs({ ...turn, deadline: 0, nowMs: 100000 })).toBeNull();
  });
});

describe("ranks and the nominate trim", () => {
  test("nominate plays at most 3 s with a 200 ms fade-out", () => {
    expect(NOMINATE_TRIM).toEqual({ playMs: 3000, fadeMs: 200 });
    const p = trimPlan(4600, NOMINATE_TRIM);
    expect(p.playS).toBeCloseTo(3);
    expect(p.fadeStartS).toBeCloseTo(2.8);
    expect(p.fadeS).toBeCloseTo(0.2);
  });
  test("ranks follow the priority list: faaah > boom > nominate > correct > swiper > wow", () => {
    expect(SOUND_RANK.faaah).toBeGreaterThan(SOUND_RANK.boom);
    expect(SOUND_RANK.boom).toBeGreaterThan(SOUND_RANK.nominate);
    expect(SOUND_RANK.nominate).toBeGreaterThan(SOUND_RANK.correct);
    expect(SOUND_RANK.correct).toBeGreaterThan(SOUND_RANK.swiper);
    expect(SOUND_RANK.swiper).toBeGreaterThan(SOUND_RANK.wow);
    expect(SOUND_RANK.showdown).toBeGreaterThan(SOUND_RANK.faaah);
  });
});

describe("tapCount", () => {
  const card = { id: "c", rank: "5", suit: "H" } as const;
  const played = (seat: number, blind?: boolean) => ({
    type: "PLAYED" as const,
    seat,
    cards: [card],
    ...(blind ? { blind } : {}),
  });
  const burn = { type: "PILE_BURNED", bySeat: 0 } as const;
  test("one tap per PLAYED event, not per card", () => {
    expect(tapCount([])).toBe(0);
    expect(tapCount([played(0)])).toBe(1);
    expect(tapCount([{ type: "PLAYED", seat: 0, cards: [card, { ...card, id: "d" }] }])).toBe(1);
  });
  test("other events add nothing; a pick-up alone is silent", () => {
    expect(tapCount([{ type: "PICKED_UP", seat: 0, count: 3 }])).toBe(0);
    expect(tapCount([played(1), burn])).toBe(1);
  });
  test("a merged batch gets one tap per PLAYED event (a burn, then the go-again play)", () => {
    expect(tapCount([played(0), burn, played(0)])).toBe(2);
  });
  test("a mystery card played (blind PLAYED) counts like any play", () => {
    expect(tapCount([played(2, true)])).toBe(1);
  });
  test("a misplay is shown as a wrong card: no tap for it (the engine emits no PLAYED for it)", () => {
    expect(tapCount([{ type: "MISPLAY_EATEN", seat: 0, rank: "5", count: 4 }])).toBe(0);
    // Another seat's legal play in the same batch still taps.
    expect(tapCount([played(1), { type: "MISPLAY_EATEN", seat: 0, rank: "5", count: 4 }])).toBe(1);
  });
  test("a counter-joker lands on the pile with only JOKER_COUNTERED: one tap", () => {
    expect(tapCount([{ type: "JOKER_COUNTERED", bySeat: 1 }])).toBe(1);
    expect(tapCount([played(0), { type: "JOKER_COUNTERED", bySeat: 1 }])).toBe(2);
  });
  test("a last-card flip showdown defers its blind PLAYED tap to the pay-off; other plays still tap", () => {
    expect(tapCount([played(2, true)], { deferLastFlip: true })).toBe(0);
    expect(tapCount([played(2, true)], { deferLastFlip: false })).toBe(1);
    expect(tapCount([played(1), played(2, true)], { deferLastFlip: true })).toBe(1);
    // A last joker the flipper eats (an "eat" showdown) is not deferred by the caller: it taps at once.
    const jokerEaten = [played(2, true), { type: "JOKER_EATEN", victimSeat: 2, count: 3 }] as never;
    expect(tapCount(jokerEaten, { deferLastFlip: false })).toBe(1);
    expect(tapCount(jokerEaten, { deferLastFlip: true })).toBe(0);
  });
  test("capped at four, spaced about 90 ms", () => {
    expect(TAP_MAX).toBe(4);
    expect(TAP_SPACING_MS).toBe(90);
    expect(tapCount(Array.from({ length: 7 }, () => played(0)))).toBe(4);
  });
});

describe("table slam", () => {
  test("first 1.2 s with a 150 ms fade-out, the rest of the file untouched", () => {
    expect(SLAM_TRIM).toEqual({ playMs: 1200, fadeMs: 150 });
    const p = trimPlan(2300, SLAM_TRIM);
    expect(p.playS).toBeCloseTo(1.2);
    expect(p.fadeStartS).toBeCloseTo(1.05);
  });
  test("the outcome follows 0.3 s after the slam", () => {
    expect(SLAM_OUTCOME_DELAY_MS).toBe(300);
  });
  test("every pay-off slams, with the outcome 0.3 s later", () => {
    for (const result of ["out", "eat"] as const) {
      for (const party of [true, false]) {
        const p = showdownPayoff(result, party);
        expect(p.slam).toBe(true);
        expect(p.outcomeDelayMs).toBe(SLAM_OUTCOME_DELAY_MS);
      }
    }
  });
  test("slam not allowed (only Reminders on): no slam, and the party blower starts at once", () => {
    const p = showdownPayoff("out", true, false);
    expect(p.slam).toBe(false);
    expect(p.outcome).toBe("partyBlower");
    expect(p.outcomeDelayMs).toBe(0);
    expect(showdownPayoff("eat", false, false).outcomeDelayMs).toBe(0);
  });
  test("remainingDelayMs: what is left of an offset, never negative", () => {
    expect(remainingDelayMs(10.3, 10)).toBeCloseTo(300);
    expect(remainingDelayMs(10.3, 10.2)).toBeCloseTo(100);
    expect(remainingDelayMs(10.3, 10.3)).toBe(0);
    expect(remainingDelayMs(10.3, 11)).toBe(0);
  });
  test("eat: wrong-card sound for everyone; out: party blower on the flipper's device only", () => {
    expect(showdownPayoff("eat", false).outcome).toBe("wrongCard");
    expect(showdownPayoff("eat", true).outcome).toBe("wrongCard");
    expect(showdownPayoff("out", true).outcome).toBe("partyBlower");
    expect(showdownPayoff("out", false).outcome).toBeNull();
  });
});
