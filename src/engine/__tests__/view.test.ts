import { describe, expect, test } from "vitest";
import { viewFor } from "../view";
import { southAfricanConfig } from "../types";
import { c, makeState, seat } from "./helpers";

describe("viewFor", () => {
  const g = makeState({
    seats: [
      seat("a", { hand: [c("9H"), c("4S")], faceUp: [c("KD")], hole: [c("AS"), c("6C")] }),
      seat("b", { hand: [c("JC")], faceUp: [c("QD")], hole: [c("3S")] }),
    ],
    drawPile: [c("7S"), c("8D")],
    pile: [c("4C")],
    burned: [c("2S")],
  });

  test("you see your own hand, never your own hole cards (spec §3)", () => {
    const v = viewFor(g, "a");
    expect(v.youSeat).toBe(0);
    expect(v.seats[0].hand?.map((x) => x.rank)).toEqual(["9", "4"]);
    expect(v.seats[0].holeCount).toBe(2);
    expect(JSON.stringify(v.seats[0])).not.toContain('"hole"');
  });

  test("opponents' hands are counts only; face-up cards are public", () => {
    const v = viewFor(g, "a");
    expect(v.seats[1].hand).toBeNull();
    expect(v.seats[1].handCount).toBe(1);
    expect(v.seats[1].faceUp.map((x) => x.rank)).toEqual(["Q"]);
  });

  test("draw pile and burned are counts; the pile is public", () => {
    const v = viewFor(g, "a");
    expect(v.drawCount).toBe(2);
    expect(v.burnedCount).toBe(1);
    expect(v.pile.map((x) => x.rank)).toEqual(["4"]);
  });

  test("no hidden card rank leaks anywhere in an opponent's serialized view", () => {
    const v = viewFor(g, "b");
    const json = JSON.stringify(v);
    expect(json).not.toContain('"rank":"9"'); // a's hand
    expect(json).not.toContain('"rank":"A"'); // a's hole
    expect(json).not.toContain('"rank":"6"'); // a's hole
    expect(json).not.toContain('"rank":"7"'); // draw pile
    expect(json).not.toContain('"rank":"8"'); // draw pile
  });

  test("a spectator (unknown playerId) sees no hands at all", () => {
    const v = viewFor(g, "stranger");
    expect(v.youSeat).toBeNull();
    expect(v.seats.every((s) => s.hand === null)).toBe(true);
  });
});

describe("viewFor SA additions", () => {
  test("interrupt, deadlines, and config are public; rngState is not", () => {
    const g2 = makeState({
      config: southAfricanConfig(2),
      seats: [seat("a", { hand: [c("9H")] }), seat("b", { hand: [c("KD")] })],
      interrupt: { kind: "joker", deadline: 5000, chain: [0] },
      phase: "jokerStandoff",
      mustAnswerNomination: false,
      turnDeadline: 1234,
      rngState: 987654,
    });
    const v = viewFor(g2, "a");
    expect(v.interrupt).toEqual({ kind: "joker", deadline: 5000, chain: [0] });
    expect(v.turnDeadline).toBe(1234);
    expect(v.mustAnswerNomination).toBe(false);
    expect(v.config.jokers).toBeGreaterThan(0);
    expect(JSON.stringify(v)).not.toContain("987654");
  });
});
