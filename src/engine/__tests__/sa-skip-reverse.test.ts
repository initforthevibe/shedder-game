// src/engine/__tests__/sa-skip-reverse.test.ts
import { describe, expect, test } from "vitest";
import { applyAction } from "../apply";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}
const sa = southAfricanConfig(2);
const fourSeats = (hands: string[][]) =>
  hands.map((h, i) => seat("p" + i, { hand: h.map(c) }));

describe("8-skip (SA)", () => {
  test("one 8 skips one player", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["8S", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const eight = g.seats[0].hand[0];
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [eight.id] });
    const next = unwrap(r);
    expect(next.activeSeat).toBe(2); // p1 skipped
    if (!isViolation(r)) {
      expect(r.events).toContainEqual({ type: "PLAYERS_SKIPPED", count: 1 });
    }
  });

  test("three 8s skip three players (wraps past the player)", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["8S", "8D", "8H", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 3).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.activeSeat).toBe(0); // skips p1,p2,p3 → back to p0
  });

  test("four 8s burn instead of skipping; burner goes again", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["8S", "8D", "8H", "8C", "4S"], ["KD"], ["KH"], ["KC"]]),
      pile: [c("6C")],
    });
    const ids = g.seats[0].hand.slice(0, 4).map((x) => x.id);
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: ids });
    const next = unwrap(r);
    expect(next.pile).toHaveLength(0);
    expect(next.activeSeat).toBe(0);
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "PLAYERS_SKIPPED")).toBe(false);
    }
  });

  test("with skip8 off (basic), an 8 is a plain card", () => {
    const g = makeState({
      seats: fourSeats([["8S", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const eight = g.seats[0].hand[0];
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [eight.id] }));
    expect(next.activeSeat).toBe(1);
  });

  test("skip passes over out players", () => {
    const seats = fourSeats([["8S", "4S"], ["KD"], [], ["KC"]]);
    seats[2].out = true;
    const g = makeState({ config: sa, seats });
    const eight = g.seats[0].hand[0];
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [eight.id] }));
    expect(next.activeSeat).toBe(3); // skip p1; p2 is out and doesn't count
  });
});

describe("Queen reversal (SA)", () => {
  test("one Q reverses direction", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["QS", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const q = g.seats[0].hand[0];
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [q.id] });
    const next = unwrap(r);
    expect(next.direction).toBe(-1);
    expect(next.activeSeat).toBe(3); // counter-clockwise from seat 0
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "DIRECTION_REVERSED")).toBe(true);
    }
  });

  test("two Qs cancel out (no reversal)", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["QS", "QD", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 2).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.direction).toBe(1);
    expect(next.activeSeat).toBe(1);
  });

  test("three Qs reverse net once", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["QS", "QD", "QH", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 3).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.direction).toBe(-1);
  });

  test("four Qs burn and do NOT reverse", () => {
    const g = makeState({
      config: sa,
      seats: fourSeats([["QS", "QD", "QH", "QC", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 4).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.pile).toHaveLength(0);
    expect(next.direction).toBe(1);
    expect(next.activeSeat).toBe(0); // burn → go again
  });
});

describe("reverse on doubles (prison toggle)", () => {
  test("exactly two same-rank cards reverse when toggle is on", () => {
    const cfg = southAfricanConfig(1);
    cfg.prison = { ...cfg.prison, reverseOnDoubles: true };
    const g = makeState({
      config: cfg,
      seats: fourSeats([["9S", "9D", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 2).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.direction).toBe(-1);
  });

  test("two Queens with both toggles: parity cancels, doubles reverses → net reverse", () => {
    const cfg = southAfricanConfig(1);
    cfg.prison = { ...cfg.prison, reverseOnDoubles: true };
    const g = makeState({
      config: cfg,
      seats: fourSeats([["QS", "QD", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 2).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.direction).toBe(-1);
  });

  test("toggle off: doubles do not reverse", () => {
    const g = makeState({
      seats: fourSeats([["9S", "9D", "4S"], ["KD"], ["KH"], ["KC"]]),
    });
    const ids = g.seats[0].hand.slice(0, 2).map((x) => x.id);
    const next = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: ids }));
    expect(next.direction).toBe(1);
  });
});
