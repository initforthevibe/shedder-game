import { expect, test } from "vitest";
import { basicConfig, southAfricanConfig } from "@/engine";
import type { GameEvent, RuleConfig } from "@/engine/types";
import type { GameView } from "@/engine/view";
import { actionCalloutFor } from "../actionCallout";

// Minimal PLAYED event for a given rank (cast past the strict Rank/Suit types).
const played = (rank: string, seat = 0): GameEvent =>
  ({ type: "PLAYED", seat, cards: [{ id: `${rank}1`, rank, suit: "S" }] } as unknown as GameEvent);

// Minimal GameView — the helper only reads seats[].out, direction, config, activeSeat.
function makeView(
  config: RuleConfig,
  opts: { seatCount?: number; direction?: 1 | -1; out?: number[] } = {},
): GameView {
  const seatCount = opts.seatCount ?? 4;
  const out = new Set(opts.out ?? []);
  return {
    youSeat: 0,
    seats: Array.from({ length: seatCount }, (_, i) => ({ out: out.has(i) })),
    direction: opts.direction ?? 1,
    activeSeat: 0,
    config,
  } as unknown as GameView;
}

test("2 → RESET, targets the next player", () => {
  const c = actionCalloutFor([played("2")], makeView(basicConfig(1)));
  expect(c?.text).toBe("RESET");
  expect(c?.targets).toEqual([1]);
});

test("5 → MIRROR only when mirror5 on", () => {
  expect(actionCalloutFor([played("5")], makeView(basicConfig(1)))?.text).toBe("MIRROR");
  const noMirror = { ...basicConfig(1), powers: { ...basicConfig(1).powers, mirror: undefined } };
  expect(actionCalloutFor([played("5")], makeView(noMirror))).toBeNull();
});

test("7 → LOWER only when under7 on", () => {
  expect(actionCalloutFor([played("7")], makeView(basicConfig(1)))?.text).toBe("LOWER");
  const noUnder = { ...basicConfig(1), powers: { ...basicConfig(1).powers, under: undefined } };
  expect(actionCalloutFor([played("7")], makeView(noUnder))).toBeNull();
});

test("next player skips an out seat", () => {
  // seat 1 is out → RESET from seat 0 targets seat 2
  const c = actionCalloutFor([played("2")], makeView(basicConfig(1), { out: [1] }));
  expect(c?.targets).toEqual([2]);
});

test("REVERSE targets next player in the new direction", () => {
  const evts: GameEvent[] = [played("Q"), { type: "DIRECTION_REVERSED" }];
  const c = actionCalloutFor(evts, makeView(southAfricanConfig(1), { direction: -1 }));
  expect(c?.text).toBe("REVERSE");
  expect(c?.targets).toEqual([3]); // (0 + -1 + 4) % 4 = 3
});

test("SKIP targets the skipped seat(s)", () => {
  const one: GameEvent[] = [played("8"), { type: "PLAYERS_SKIPPED", count: 1 }];
  expect(actionCalloutFor(one, makeView(southAfricanConfig(1)))?.targets).toEqual([1]);
  const two: GameEvent[] = [played("8"), { type: "PLAYERS_SKIPPED", count: 2 }];
  expect(actionCalloutFor(two, makeView(southAfricanConfig(1)))?.targets).toEqual([1, 2]);
});

test("SKIP never targets the actor when it wraps (heads-up double 8)", () => {
  const evts: GameEvent[] = [played("8", 0), { type: "PLAYERS_SKIPPED", count: 2 }];
  const c = actionCalloutFor(evts, makeView(southAfricanConfig(1), { seatCount: 2 }));
  expect(c?.targets).toEqual([1]); // only the opponent, not seat 0 (the actor)
});

test("STOLEN / COUNTERED / TAX FORFEITED are global", () => {
  const stolen: GameEvent[] = [played("9"), { type: "TURN_STOLEN", seat: 0, rank: "9" } as unknown as GameEvent];
  expect(actionCalloutFor(stolen, makeView(southAfricanConfig(1)))).toMatchObject({ text: "STOLEN!", targets: "global" });
  const countered: GameEvent[] = [{ type: "COUNTER_EIGHT", seat: 1, count: 1 } as unknown as GameEvent];
  expect(actionCalloutFor(countered, makeView(southAfricanConfig(1)))).toMatchObject({ text: "COUNTERED!", targets: "global" });
  const tax: GameEvent[] = [{ type: "TAX_FORFEITED", playerId: "p" } as unknown as GameEvent];
  expect(actionCalloutFor(tax, makeView(southAfricanConfig(1)))).toMatchObject({ targets: "global" });
});

test("COUNTERED survives a same-batch burn (four-of-a-kind counter)", () => {
  const evts: GameEvent[] = [
    { type: "COUNTER_EIGHT", seat: 1, count: 4 } as unknown as GameEvent,
    { type: "PILE_BURNED", bySeat: 1 },
  ];
  expect(actionCalloutFor(evts, makeView(southAfricanConfig(1)))?.text).toBe("COUNTERED!");
});

test("burn suppresses the quick callout", () => {
  const evts: GameEvent[] = [played("10"), { type: "PILE_BURNED", bySeat: 0 }];
  expect(actionCalloutFor(evts, makeView(basicConfig(1)))).toBeNull();
});

test("plain rank → null", () => {
  expect(actionCalloutFor([played("9")], makeView(basicConfig(1)))).toBeNull();
});
