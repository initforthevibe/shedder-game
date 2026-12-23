import { describe, expect, test } from "vitest";
import { applyAction, resolveSlapWindow } from "../apply";
import { isViolation, southAfricanConfig } from "../types";
import type { GameState } from "../types";
import { c, makeState, seat } from "./helpers";

function unwrap(r: ReturnType<typeof applyAction>): GameState {
  if (isViolation(r)) throw new Error(r.error);
  return r.state;
}

function slapConfig() {
  const cfg = southAfricanConfig(1);
  cfg.prison = { ...cfg.prison, slap: true };
  return cfg;
}

function burnState() {
  return makeState({
    config: slapConfig(),
    seats: [
      seat("a", { hand: [c("10H"), c("4S")] }),
      seat("b", { hand: [c("KD")] }),
      seat("c", { hand: [c("KH")] }),
    ],
    pile: [c("AC")],
    drawPile: [c("6D"), c("7C")],
  });
}

describe("slap window", () => {
  test("a burn opens the slap window when the toggle is on", () => {
    const g = burnState();
    const ten = g.seats[0].hand[0];
    const r = applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 });
    const s = unwrap(r);
    expect(s.phase).toBe("slapWindow");
    expect(s.interrupt).toMatchObject({
      kind: "slap", deadline: 1000 + slapConfig().timers.slapMs, resumeSeat: 0, resumeGoAgain: true,
    });
    if (!isViolation(r)) {
      expect(r.events.some((e) => e.type === "SLAP_WINDOW_OPENED")).toBe(true);
    }
  });

  test("toggle off: burns do not open a window", () => {
    const g = burnState();
    g.config = southAfricanConfig(1); // slap off
    const ten = g.seats[0].hand[0];
    const s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id] }));
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(0);
  });

  test("taps record once per seat; normal actions are rejected during the window", () => {
    const g = burnState();
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 1100 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 0, at: 1200 }));
    expect(isViolation(applyAction(s, { type: "slap", seat: 1, at: 1300 }))).toBe(true); // double tap
    expect(isViolation(applyAction(s, { type: "pickUpPile", seat: 1 }))).toBe(true);
    if (s.interrupt?.kind === "slap") {
      expect(s.interrupt.taps).toEqual([{ seat: 1, at: 1100 }, { seat: 0, at: 1200 }]);
    }
  });

  test("resolution penalizes the only non-tapper with a draw-pile card, then the burner resumes", () => {
    const g = burnState();
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 0, at: 1100 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 1200 }));
    const events: Parameters<typeof resolveSlapWindow>[1] = [];
    const before = s.seats[2].hand.length;
    resolveSlapWindow(s, events);
    expect(s.seats[2].hand.length).toBe(before + 1); // c never tapped
    expect(events).toContainEqual({ type: "SLAP_PENALTY", seat: 2 });
    expect(s.phase).toBe("turn");
    expect(s.activeSeat).toBe(0); // burner goes again
  });

  test("all tapped: the slowest tap is penalized", () => {
    const g = burnState();
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 2, at: 1100 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 0, at: 1200 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 1900 }));
    const events: Parameters<typeof resolveSlapWindow>[1] = [];
    resolveSlapWindow(s, events);
    expect(events).toContainEqual({ type: "SLAP_PENALTY", seat: 1 });
  });

  test("empty deck: the slowest takes the lowest plain card from the burned pile", () => {
    const g = burnState();
    g.drawPile = [];
    g.burned = [c("10S"), c("9D"), c("2C"), c("4H"), c("JOKER"), c("6C")];
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 0, at: 1100 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 1200 }));
    const events: Parameters<typeof resolveSlapWindow>[1] = [];
    const before = s.seats[2].hand.length;
    const burnedBefore = s.burned.length;
    resolveSlapWindow(s, events);
    expect(s.seats[2].hand.length).toBe(before + 1);
    expect(s.seats[2].hand.some((x) => x.rank === "4" && x.suit === "H")).toBe(true); // lowest plain: 4, not the 2, 10 or joker
    expect(s.burned.length).toBe(burnedBefore - 1);
    expect(events).toContainEqual({ type: "SLAP_PENALTY", seat: 2, from: "burned" });
    expect(s.phase).toBe("turn");
  });

  test("empty deck and no plain card burned: the slowest is still named, without a card", () => {
    const g = burnState();
    g.drawPile = [];
    g.burned = [c("10S"), c("2C")];
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 0, at: 1100 }));
    s = unwrap(applyAction(s, { type: "slap", seat: 1, at: 1200 }));
    const events: Parameters<typeof resolveSlapWindow>[1] = [];
    const before = s.seats[2].hand.length;
    resolveSlapWindow(s, events);
    expect(s.seats[2].hand.length).toBe(before);
    expect(events).toContainEqual({ type: "SLAP_PENALTY", seat: 2, noCard: true });
    expect(s.phase).toBe("turn");
  });

  test("a second slap window works like the first", () => {
    const g = burnState();
    g.seats[0].hand.push(c("10D"));
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [g.seats[0].hand[0].id], at: 1000 }));
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 60_000 }));
    expect(s.phase).toBe("turn");
    const ten = s.seats[0].hand.find((x) => x.rank === "10")!;
    const r = applyAction(s, { type: "playCards", seat: 0, cardIds: [ten.id], at: 70_000 });
    if (isViolation(r)) throw new Error(r.error);
    expect(r.state.phase).toBe("slapWindow");
    const done = applyAction(r.state, { type: "resolveDeadline", at: 140_000 });
    if (isViolation(done)) throw new Error(done.error);
    expect(done.events.some((e) => e.type === "SLAP_PENALTY")).toBe(true);
  });

  test("game finishing during slap resolution leaves no stale interrupt", () => {
    const g = makeState({
      config: slapConfig(),
      seats: [
        seat("a", { hand: [c("10H")] }), // last card, 2-player game
        seat("b", { hand: [c("KD"), c("KH")] }),
      ],
      pile: [c("AC")],
      drawPile: [],
    });
    const ten = g.seats[0].hand[0];
    let s = unwrap(applyAction(g, { type: "playCards", seat: 0, cardIds: [ten.id], at: 1000 }));
    expect(s.phase).toBe("slapWindow");
    s = unwrap(applyAction(s, { type: "resolveDeadline", at: 1000 + slapConfig().timers.slapMs + 1 }));
    expect(s.phase).toBe("finished");
    expect(s.interrupt).toBeNull();
    expect(s.finishedOrder).toEqual(["a", "b"]);
    // a second poke is a harmless no-op
    const again = applyAction(s, { type: "resolveDeadline", at: 999_999 });
    expect(isViolation(again)).toBe(false);
    expect(unwrap(again).finishedOrder).toEqual(["a", "b"]);
  });
});
