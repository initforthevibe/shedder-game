// Custom rulesets, phase 1 (spec: docs/superpowers/specs/2026-11-15-custom-rulesets-design.md).
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { canPlayRank, effectiveTop, isWild } from "../cards";
import { buildDeck } from "../deck";
import { legalActions } from "../legal";
import {
  answersNomination, hasAdvancedPowers, isPlain, jokerCount, powerOf, powersOf, rankOf, rulesetProblem,
} from "../powers";
import { advancedConfig, isViolation, standardConfig } from "../types";
import type { GameState, RuleConfig } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const pile = (...specs: string[]) => specs.map(c);

/** Mirror on the 3, burn on the K, skip on the 9, reset on the J: the 5, 10 and 2 are plain. */
const moved: RuleConfig = {
  ...standardConfig(1),
  powers: { reset: "J", mirror: "3", under: "7", burn: "K", skip: "9" },
  jokers: 0,
};

describe("powers on any rank", () => {
  test("each rank reports its power; plain cards have none", () => {
    expect(powerOf("3", moved)).toBe("mirror");
    expect(powerOf("K", moved)).toBe("burn");
    expect(powerOf("5", moved)).toBeNull();
    expect(powerOf("2", moved)).toBeNull();
    expect(rankOf("skip", moved)).toBe("9");
    expect(rankOf("reverse", moved)).toBeNull();
    expect(isPlain("10", moved)).toBe(true);
    expect(isPlain("JOKER", moved)).toBe(false);
  });

  test("wild cards follow the power: J (reset), K (burn), 3 (mirror); the 2 and 10 are plain now", () => {
    for (const r of ["J", "K", "3"] as const) expect(isWild(r, moved)).toBe(true);
    for (const r of ["2", "10", "5"] as const) expect(isWild(r, moved)).toBe(false);
  });

  test("the mirror card is transparent wherever it sits; a plain 5 is just a 5", () => {
    expect(effectiveTop(pile("8H", "3S", "3D"), moved)).toBe("8");
    expect(effectiveTop(pile("8H", "5S"), moved)).toBe("5");
  });

  test("plain cards compare by natural value: a plain 2 is the lowest, a plain 10 sits between 9 and J", () => {
    expect(canPlayRank("2", pile("4S"), moved)).toBe(false);
    expect(canPlayRank("4", pile("2S"), moved)).toBe(true);
    expect(canPlayRank("10", pile("8S"), moved)).toBe(true);
    expect(canPlayRank("8", pile("10S"), moved)).toBe(false);
  });

  test("the reset (on J) opens the pile; the burn card (on K) plays on the under card", () => {
    expect(canPlayRank("4", pile("QS", "JD"), moved)).toBe(true);
    expect(canPlayRank("K", pile("7S"), moved)).toBe(true);
    expect(canPlayRank("K", pile("QS"), moved)).toBe(true);
  });

  test("playing the burn card (K) burns the pile and the player goes again", () => {
    const g = makeState({
      config: moved,
      seats: [seat("a", { hand: [c("KS"), c("4D"), c("6D")] }), seat("b", { hand: [c("8D")] })],
      pile: pile("6S", "8H"),
      drawPile: [],
    });
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1 }));
    expect(s.pile).toHaveLength(0);
    expect(s.activeSeat).toBe(0);
  });

  test("the skip card (on 9) skips; a plain 8 does not", () => {
    const three = (card: string) =>
      makeState({
        config: moved,
        seats: [seat("a", { hand: [c(card), c("4D")] }), seat("b", { hand: [c("QD")] }), seat("c", { hand: [c("QH")] })],
        pile: pile("6S"),
        drawPile: [],
      });
    const g9 = three("9S");
    expect(unwrap(applyAction(g9, { type: "playCards", seat: 0, cardIds: [g9.seats[0].hand[0].id], at: 1 })).activeSeat).toBe(2);
    const g8 = three("8S");
    expect(unwrap(applyAction(g8, { type: "playCards", seat: 0, cardIds: [g8.seats[0].hand[0].id], at: 1 })).activeSeat).toBe(1);
  });

  test("nomination answers follow the powers: reset, mirror and nominate cards, and jokers", () => {
    const adv = { ...advancedConfig(1), powers: { ...advancedConfig(1).powers, nominate: "K" as const, mirror: "3" as const } };
    expect(answersNomination("K", adv)).toBe(true);
    expect(answersNomination("3", adv)).toBe(true);
    expect(answersNomination("5", adv)).toBe(false);
    expect(answersNomination("A", adv)).toBe(false);
    expect(answersNomination("JOKER", adv)).toBe(true);
  });
});

describe("starting player: lowest plain card, then suit", () => {
  function start(config: RuleConfig, hands: string[][]): number {
    let g = makeState({
      config,
      phase: "swap",
      activeSeat: -1,
      seats: hands.map((h, i) => ({ ...seat(["a", "b", "c"][i], { hand: h.map(c) }), lockedSwap: false })),
      pile: [],
    });
    for (let i = 0; i < hands.length; i++) g = unwrap(applyAction(g, { type: "lockSwap", seat: i }));
    return g.activeSeat;
  }
  const mirrorOn3: RuleConfig = { ...standardConfig(1), powers: { reset: "2", mirror: "3", under: "7", burn: "10" } };

  test("with the mirror on the 3, the 4 is the starting rank (the 3s don't count)", () => {
    expect(start(mirrorOn3, [["3C", "KD"], ["4H", "9S"], ["4D", "QS"]])).toBe(2);
  });
  test("nobody holds a 4: move up through the plain ranks (5 is plain here)", () => {
    expect(start(mirrorOn3, [["3C", "KD"], ["6H", "9S"], ["5S", "QS"]])).toBe(2);
  });
  test("a plain 2 (reset moved away) is the lowest card and starts", () => {
    expect(start(moved, [["4C", "KD"], ["2S", "9S"]])).toBe(1);
  });
});

describe("joker count", () => {
  test("0 to 8 jokers on top of one deck, ids unique", () => {
    for (const n of [0, 1, 2, 4, 6, 8]) {
      const deck = buildDeck({ ...standardConfig(1), jokers: n });
      expect(deck.filter((x) => x.rank === "JOKER")).toHaveLength(n);
      expect(new Set(deck.map((x) => x.id)).size).toBe(52 + n);
    }
  });

  test("four stacked jokers burn on a counter: nobody eats, the counterer goes again", () => {
    // a throws, b counters, c counters, a counters again: four jokers on top of the 6.
    const g = makeState({
      config: { ...advancedConfig(1), jokers: 8 },
      seats: [
        seat("a", { hand: [c("JOKER"), c("JOKER"), c("4S")] }),
        seat("b", { hand: [c("JOKER"), c("KD")] }),
        seat("c", { hand: [c("JOKER"), c("9H")] }),
      ],
      pile: [c("6S")],
      drawPile: [],
    });
    const joker = (st: GameState, i: number) => st.seats[i].hand.find((x) => x.rank === "JOKER")!.id;
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [joker(g, 0)], at: 1 }));
    expect(s.phase).toBe("jokerStandoff");
    s = unwrap(applyAction(s, { type: "counterJoker", seat: 1, cardId: joker(s, 1), at: 2 }));
    s = unwrap(applyAction(s, { type: "counterJoker", seat: 2, cardId: joker(s, 2), at: 3 }));
    expect(s.phase).toBe("jokerStandoff"); // three stacked: still a stand-off
    const r = applyAction(s, { type: "counterJoker", seat: 0, cardId: joker(s, 0), at: 4 });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.events.map((e) => e.type)).toEqual(["JOKER_COUNTERED", "PILE_BURNED"]);
    expect(r.state.pile).toHaveLength(0);
    expect(r.state.phase).toBe("turn");
    expect(r.state.interrupt).toBeNull();
    expect(r.state.activeSeat).toBe(0);
    expect(r.state.seats.some((x) => x.hand.some((card) => card.rank === "6"))).toBe(false); // nobody ate
    expect(legalActions(r.state, "a").playableCardIds.length).toBeGreaterThan(0);
  });
});

describe("rulesets stored before powers could move still read the same", () => {
  // The JSON shape a room, game or league saved before this change (fixed switches, no powers).
  const legacyAdvanced = {
    deckCount: 1,
    cards: { mirror5: true, under7: true, skip8: true, reverseQ: true, nominateA: true, joker: true, fourKindSteal: true, counterEight: true },
    prison: standardConfig(1).prison,
    timers: standardConfig(1).timers,
  } as unknown as RuleConfig;
  const legacyBasic = {
    ...legacyAdvanced,
    cards: { mirror5: true, under7: true, skip8: false, reverseQ: false, nominateA: false, joker: false, fourKindSteal: true, counterEight: false },
  } as unknown as RuleConfig;

  test("old switches map to the same powers and joker count as the presets", () => {
    expect(powersOf(legacyAdvanced)).toEqual(advancedConfig(1).powers);
    expect(jokerCount(legacyAdvanced)).toBe(2);
    expect(powersOf(legacyBasic)).toEqual(standardConfig(1).powers);
    expect(jokerCount(legacyBasic)).toBe(0);
    expect(hasAdvancedPowers(legacyAdvanced)).toBe(true);
    expect(hasAdvancedPowers(legacyBasic)).toBe(false);
  });

  test("an in-progress game saved with the old shape keeps playing (an 8 still skips)", () => {
    const g = makeState({
      config: legacyAdvanced,
      seats: [seat("a", { hand: [c("8S"), c("4D")] }), seat("b", { hand: [c("QD")] }), seat("c", { hand: [c("QH")] })],
      pile: pile("6S"),
      drawPile: [],
    });
    expect(unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1 })).activeSeat).toBe(2);
  });
});

describe("validation", () => {
  test("one power per rank, real ranks only, an allowed joker count", () => {
    expect(rulesetProblem({ reset: "2", mirror: "3" }, 2)).toBeNull();
    expect(rulesetProblem({ reset: "2", mirror: "2" }, 2)).toBe("two powers on 2");
    expect(rulesetProblem({ reset: "JOKER" }, 0)).toBe("bad rank for reset");
    expect(rulesetProblem({ teleport: "3" }, 0)).toBe("unknown power: teleport");
    expect(rulesetProblem({}, 5)).toBe("bad joker count");
    expect(rulesetProblem([], 0)).toBe("powers must be an object");
  });
});
