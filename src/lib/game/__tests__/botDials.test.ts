import { describe, expect, test } from "vitest";
import { advancedConfig, applyAction, createGame, isViolation, standardConfig } from "@/engine";
import type { Card, GameState, Rank, RuleConfig } from "@/engine";
import { ZERO_DIFFICULTY, type BotDifficulty } from "../botDifficulty";
import { botMove } from "../botMove";
import { botToAct } from "../botToAct";

const ALL = (v: number): BotDifficulty => ({
  focusOnHuman: v, jokerCounterRate: v, reverseToFeed: v, holdJokers: v, avoidFeeding: v, swapWell: v, spendBigPile: v, forcePickUp: v, luckyFlip: v, holdPowers: v,
});
const only = (k: keyof BotDifficulty, v = 1): BotDifficulty => ({ ...ZERO_DIFFICULTY, [k]: v });

let n = 0;
const card = (rank: Rank): Card => ({ id: `t${n++}-${rank}`, rank, suit: rank === "JOKER" ? "X" : "S" });

/** A started game (turn phase) with the four seats set to exactly the given cards. */
function table(
  config: RuleConfig,
  seats: { hand?: Rank[]; faceUp?: Rank[]; hole?: Rank[] }[],
  over: Omit<Partial<GameState>, "pile"> & { pile?: Rank[] } = {},
): GameState {
  let g = createGame({ seed: "dials", playerIds: ["you", "bot-1", "bot-2", "bot-3"], config });
  for (let s = 0; s < 4; s++) {
    const r = applyAction(g, { type: "lockSwap", seat: s });
    if (isViolation(r)) throw new Error(r.error);
    g = r.state;
  }
  const { pile, ...rest } = over;
  g = {
    ...g,
    seats: g.seats.map((s, i) => ({
      ...s,
      hand: (seats[i]?.hand ?? []).map(card),
      faceUp: (seats[i]?.faceUp ?? ["3", "3", "3"]).map(card),
      hole: (seats[i]?.hole ?? ["4", "4", "4"]).map(card),
    })),
    pile: (pile ?? []).map(card),
    drawPile: [],
    ...rest,
  };
  return g;
}

const noRandom = () => {
  throw new Error("the random source must not be touched");
};

describe("no difficulty: exactly the old policy", () => {
  test("never touches the random source", () => {
    const g = table(advancedConfig(1), [{}, { hand: ["4", "9"] }, {}, {}], { activeSeat: 1, pile: ["3"] });
    expect(() => botMove(g, 1, { random: noRandom })).not.toThrow();
    const nom: GameState = {
      ...g, phase: "aceNomination", interrupt: { kind: "nomination", deadline: 0, nominator: 2 },
    };
    expect(botMove(nom, 2, { random: noRandom })).toMatchObject({ type: "nominate" });
  });

  test("an all-zero difficulty never touches it either and picks the same move", () => {
    const g = table(advancedConfig(1), [{ hand: ["9"] }, { hand: ["4", "9"] }, {}, {}], { activeSeat: 3, pile: ["3"] });
    for (let seat = 1; seat <= 3; seat++) {
      expect(botMove(g, seat, { difficulty: ZERO_DIFFICULTY, random: noRandom })).toEqual(botMove(g, seat));
    }
  });
});

describe("spending reserve cards early", () => {
  const difficulty = only("spendEarlyChance", 0.25);

  test.each(["2", "10", "JOKER"] as const)("sometimes uses a legal %s before an ordinary card", (rank) => {
    const g = table(advancedConfig(1), [{}, { hand: ["4", rank] }], { activeSeat: 1 });
    const [plain, reserve] = g.seats[1].hand;
    expect(botMove(g, 1, { difficulty, random: () => 0.24 })).toMatchObject({ cardIds: [reserve.id] });
    expect(botMove(g, 1, { difficulty, random: () => 0.25 })).toMatchObject({ cardIds: [plain.id] });
    expect(botMove(g, 1, { difficulty: ZERO_DIFFICULTY, random: noRandom })).toMatchObject({ cardIds: [plain.id] });
  });

  test("follows the configured burn rank at Zen Monastery", () => {
    const config = standardConfig(1);
    const g = table({ ...config, powers: { ...config.powers, burn: "9" } },
      [{}, { hand: ["4", "10", "9"] }], { activeSeat: 1 });
    expect(botMove(g, 1, { difficulty, random: () => 0 })).toMatchObject({ cardIds: [g.seats[1].hand[2].id] });
  });
});

describe("focusOnHuman", () => {
  const nomination = (human = { out: false }) => {
    const g = table(advancedConfig(1), [{ hand: ["4", "5", "6", "7", "8"] }, { hand: ["9"], faceUp: [], hole: [] }, { hand: ["6", "6"] }, { hand: ["8", "8", "8"] }]);
    return { ...g, seats: g.seats.map((s, i) => (i === 0 ? { ...s, out: human.out } : s)), phase: "aceNomination" as const, interrupt: { kind: "nomination" as const, deadline: 0, nominator: 2 } };
  };

  test("an Ace nominates the human at the dial's rate; otherwise the opponent with the fewest cards", () => {
    const g = nomination();
    const base = botMove(g, 2);
    expect(base).toEqual({ type: "nominate", seat: 2, targetSeat: 1 }); // the old rule: fewest cards
    expect(botMove(g, 2, { difficulty: only("focusOnHuman", 0.5), random: () => 0.4 })).toMatchObject({ targetSeat: 0 });
    expect(botMove(g, 2, { difficulty: only("focusOnHuman", 0.5), random: () => 0.6 })).toEqual(base);
    expect(botMove(g, 2, { difficulty: only("focusOnHuman", 0) })).toEqual(base);
  });

  test("a human who is out is never aimed at", () => {
    const g = nomination({ out: true });
    expect(botMove(g, 2, { difficulty: only("focusOnHuman", 1), random: () => 0 })).toMatchObject({ targetSeat: 1 });
  });

  test("a bot holding the Ace plays it to hit the human, instead of a lower card", () => {
    const g = table(advancedConfig(1), [{ hand: ["4"] }, {}, {}, { hand: ["A", "K"] }], { activeSeat: 3, pile: ["3"] });
    const base = botMove(g, 3);
    expect(base).toMatchObject({ type: "playCards", cardIds: [expect.stringContaining("K")] });
    const aimed = botMove(g, 3, { difficulty: only("focusOnHuman"), random: () => 0 });
    expect(aimed).toMatchObject({ type: "playCards", cardIds: [expect.stringContaining("A")] });
  });
});

describe("jokerCounterRate", () => {
  const standoff = (thrower: number): GameState => {
    const g = table(advancedConfig(1), [{ hand: ["5"] }, { hand: ["JOKER", "4"] }, { hand: ["4"] }, { hand: ["JOKER"] }], {
      phase: "jokerStandoff", activeSeat: thrower, pile: ["9", "JOKER"],
    });
    return { ...g, interrupt: { kind: "joker", deadline: 9e9, chain: [thrower] } };
  };

  test("answers a joker the human threw, at the rate", () => {
    const g = standoff(0);
    expect(botMove(g, 1, { difficulty: only("jokerCounterRate"), random: () => 0.99 })).toMatchObject({ type: "counterJoker", seat: 1 });
    expect(botMove(standoff(0), 1, { difficulty: only("jokerCounterRate", 0.3), random: () => 0.5 })).toBeNull();
    expect(botMove(standoff(0), 1, { difficulty: only("jokerCounterRate", 0.3), random: () => 0.1 })).toMatchObject({ type: "counterJoker" });
    expect(botMove(standoff(0), 1, { difficulty: only("jokerCounterRate", 0) })).toBeNull();
  });

  test("leaves a joker a bot threw alone, as bots always did", () => {
    expect(botMove(standoff(2), 1, { difficulty: ALL(1), random: () => 0 })).toBeNull();
    expect(botMove(standoff(2), 3, { difficulty: ALL(1), random: () => 0 })).toBeNull();
  });

  test("a bot with no joker cannot counter", () => {
    expect(botMove(standoff(0), 2, { difficulty: only("jokerCounterRate"), random: () => 0 })).toBeNull();
  });

  test("botToAct names the countering bot only with dials; without them nobody acts, as before", () => {
    expect(botToAct(standoff(0))).toBeNull();
    expect(botToAct(standoff(0), { difficulty: only("jokerCounterRate"), random: () => 0 })).toBe(1);
    expect(botToAct(standoff(0), { difficulty: only("jokerCounterRate", 0), random: () => 0 })).toBeNull();
  });

  test("the roll is made once per bot and state, however often the scheduler asks", () => {
    const g = standoff(0);
    let calls = 0;
    const random = () => (calls++, 0.2);
    const opts = { difficulty: only("jokerCounterRate", 0.5), random };
    botToAct(g, opts);
    botMove(g, 1, opts);
    botToAct(g, opts);
    botMove(g, 1, opts);
    expect(calls).toBe(1);
  });
});

describe("holdJokers", () => {
  test("keeps the joker unless the human is the next to be hit", () => {
    const hand: Rank[] = ["JOKER", "4"];
    const notNext = table(advancedConfig(1), [{ hand: ["9"] }, { hand }, {}, {}], { activeSeat: 1, pile: ["3"] });
    const next = table(advancedConfig(1), [{ hand: ["9"] }, {}, {}, { hand }], { activeSeat: 3, pile: ["3"] });
    const opts = { difficulty: only("holdJokers"), random: () => 0 };
    expect(botMove(notNext, 1, opts)).toMatchObject({ cardIds: [expect.stringContaining("4")] });
    expect(botMove(next, 3, opts)).toMatchObject({ cardIds: [expect.stringContaining("JOKER")] });
    expect(botMove(next, 3, { difficulty: only("holdJokers", 0) })).toMatchObject({ cardIds: [expect.stringContaining("4")] });
  });

  test("a joker that is the only legal play is still played", () => {
    const g = table(advancedConfig(1), [{ hand: ["9"] }, { hand: ["JOKER"] }, {}, {}], { activeSeat: 1, pile: ["K"] });
    expect(botMove(g, 1, { difficulty: only("holdJokers"), random: () => 0 })).toMatchObject({ type: "playCards" });
  });
});

describe("avoidFeeding", () => {
  test("when the human acts next, plays the card that leaves them the fewest answers", () => {
    // seat 3 plays, seat 0 (the human) is next. The human holds 7 and 8: after a 6 both answer, after a K neither.
    const g = table(standardConfig(1), [{ hand: ["7", "8"] }, {}, {}, { hand: ["6", "K"] }], { activeSeat: 3, pile: ["3"] });
    expect(botMove(g, 3)).toMatchObject({ cardIds: [expect.stringContaining("6")] });
    expect(botMove(g, 3, { difficulty: only("avoidFeeding"), random: () => 0 })).toMatchObject({ cardIds: [expect.stringContaining("K")] });
    expect(botMove(g, 3, { difficulty: only("avoidFeeding", 0.5), random: () => 0.9 })).toMatchObject({ cardIds: [expect.stringContaining("6")] });
  });

  test("only when the human is next: a bot two seats ahead plays as ever", () => {
    const g = table(standardConfig(1), [{ hand: ["7", "8"] }, {}, { hand: ["6", "K"] }, {}], { activeSeat: 2, pile: ["3"] });
    expect(botMove(g, 2, { difficulty: only("avoidFeeding"), random: () => 0 })).toEqual(botMove(g, 2));
  });
});

describe("reverseToFeed", () => {
  test("turns a bad pile on the human: the Queen from the seat the human follows once reversed", () => {
    // bot-1 plays; going on it is bot-2 and going back it is the human. The pile is big.
    const g = table(advancedConfig(1), [{ hand: ["9"] }, { hand: ["J", "Q"] }, {}, {}], { activeSeat: 1, pile: ["4", "5", "6", "7", "9"] });
    expect(botMove(g, 1)).toMatchObject({ cardIds: [expect.stringContaining("J")] });
    const aimed = botMove(g, 1, { difficulty: only("reverseToFeed"), random: () => 0 });
    expect(aimed).toMatchObject({ type: "playCards", cardIds: [expect.stringContaining("Q")] });
    expect((aimed as { cardIds: string[] }).cardIds).toHaveLength(1);
  });

  test("not when the pile is small and the human can answer it", () => {
    const g = table(advancedConfig(1), [{ hand: ["9"] }, { hand: ["J", "Q"] }, {}, {}], { activeSeat: 1, pile: ["9"] });
    expect(botMove(g, 1, { difficulty: only("reverseToFeed"), random: () => 0 })).toEqual(botMove(g, 1));
  });
});
