import { describe, expect, test } from "vitest";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { reservesPlaySlot } from "../ActionBar";
import { blockLabel, drawLabel, reservesDrawSlot, showsDrawKey, slotKeyFor } from "@/lib/game/powerUpKeys";

const view = (phase: string) => ({ phase, steal: null }) as unknown as GameView;
const legal = (over: Partial<LegalActions>) => ({ playableCardIds: [], canPickUp: false, allowAnyCard: false, ...over }) as LegalActions;

test("Play's slot is reserved on your turn when you can pick up and could play", () => {
  expect(reservesPlaySlot(view("turn"), legal({ canPickUp: true, playableCardIds: ["a"] }), true)).toBe(true);
  expect(reservesPlaySlot(view("turn"), legal({ canPickUp: true, allowAnyCard: true }), true)).toBe(true);
});

test("no slot when nothing is playable, off turn, in the swap phase or when you cannot pick up", () => {
  expect(reservesPlaySlot(view("turn"), legal({ canPickUp: true }), true)).toBe(false);
  expect(reservesPlaySlot(view("turn"), legal({ canPickUp: true, playableCardIds: ["a"] }), false)).toBe(false);
  expect(reservesPlaySlot(view("swap"), legal({ canPickUp: true, playableCardIds: ["a"] }), true)).toBe(false);
  expect(reservesPlaySlot(view("turn"), legal({ playableCardIds: ["a"] }), true)).toBe(false);
});

test("an extra draw (which implies nothing playable) never reserves Play's slot: Pick up is unchanged", () => {
  expect(reservesPlaySlot(view("turn"), legal({ canPickUp: true, canExtraDraw: true }), true)).toBe(false);
});

test("Draw shows on your turn in the turn phase only when legal says so", () => {
  expect(showsDrawKey(view("turn"), legal({ canPickUp: true, canExtraDraw: true }), true)).toBe(true);
  expect(showsDrawKey(view("turn"), legal({ canPickUp: true }), true)).toBe(false);
  expect(showsDrawKey(view("turn"), legal({ canExtraDraw: true }), false)).toBe(false);
  expect(showsDrawKey(view("swap"), legal({ canExtraDraw: true }), true)).toBe(false);
});

test("the key labels carry the count from myPowerUps", () => {
  const v = (p: { blockers: number; draws: number } | null) => ({ myPowerUps: p }) as unknown as GameView;
  expect(drawLabel(v({ blockers: 0, draws: 2 }))).toBe("Draw (2)");
  expect(blockLabel(v({ blockers: 1, draws: 0 }))).toBe("Block (1)");
  expect(drawLabel(v(null))).toBe("Draw");
  expect(blockLabel(v(null))).toBe("Block");
});

describe("Pick up keeps its spot in a power-up game", () => {
  const pv = (draws: number | null) => ({ phase: "turn", steal: null, myPowerUps: draws === null ? null : { blockers: 0, draws } }) as unknown as GameView;
  test("(a) draws left and stuck: Draw shows in the slot", () => {
    const l = legal({ canPickUp: true, canExtraDraw: true });
    expect(showsDrawKey(pv(2), l, true)).toBe(true);
    expect(reservesDrawSlot(pv(2), l, true)).toBe(true);
  });
  test("(b) draws spent and stuck: no Draw key but the slot stays reserved", () => {
    const l = legal({ canPickUp: true });
    expect(showsDrawKey(pv(0), l, true)).toBe(false);
    expect(reservesDrawSlot(pv(0), l, true)).toBe(true);
  });
  test("(c) no power-ups: nothing reserved, today's Pick up the pile alone", () => {
    const l = legal({ canPickUp: true });
    expect(reservesDrawSlot(pv(null), l, true)).toBe(false);
    expect(reservesPlaySlot(pv(null), l, true)).toBe(false);
  });
  test("not your turn or no pick-up: nothing reserved", () => {
    expect(reservesDrawSlot(pv(0), legal({ canPickUp: true }), false)).toBe(false);
    expect(reservesDrawSlot(pv(0), legal({}), true)).toBe(false);
  });
});

describe("the slot key: a selection wins the slot over Draw", () => {
  const drawLegal = legal({ canPickUp: true, canExtraDraw: true, allowAnyCard: true });

  test("no selection and Draw is legal: Draw", () => {
    expect(slotKeyFor(view("turn"), drawLegal, true, false)).toBe("draw");
  });

  test("a selection with Draw legal (an Expert table: any card may be played): Play, not Draw", () => {
    expect(slotKeyFor(view("turn"), drawLegal, true, true)).toBe("play");
  });

  test("a selection without Draw: Play on your turn; none off turn", () => {
    expect(slotKeyFor(view("turn"), legal({ canPickUp: true, playableCardIds: ["a"] }), true, true)).toBe("play");
    expect(slotKeyFor(view("turn"), legal({ canPickUp: true, playableCardIds: ["a"] }), false, true)).toBeNull();
  });

  test("nothing selected and no Draw: an empty slot", () => {
    expect(slotKeyFor(view("turn"), legal({ canPickUp: true, playableCardIds: ["a"] }), true, false)).toBeNull();
  });
});
