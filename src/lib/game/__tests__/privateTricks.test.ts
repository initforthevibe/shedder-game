import { expect, test } from "vitest";
import { isViolation, type GameState } from "@/engine";
import { KINDS } from "@/lib/journey/tricks";
import { buildRoomConfig } from "../config";
import { validateClientAction } from "../clientAction";
import { playerViewBody } from "../playerViews";
import { applyTableAction, prepareTable, type PersonalView, type Pick, type TableAction } from "../privateTricks";

function start(jokers = 2, seed = "test") {
  const config = { ...buildRoomConfig({ preset: "sa", tableTricks: true }), jokers };
  return prepareTable({ config, playerIds: ["a", "b"], seed }, 100);
}
function play(s: GameState, action: TableAction) {
  const r = applyTableAction(s, action);
  if (isViolation(r)) throw Error(r.error);
  return r.state;
}
const pick = (s: GameState, seat: number, pair: Pick) => play(s, { type: "equip", seat, pair, at: 101 });
const view = (s: GameState, id = "b") => playerViewBody(s, id, 100).view as PersonalView;
function turn(pair: Pick) {
  const s = pick(pick(start(), 0, ["draws", "blockers"]), 1, pair);
  s.phase = "turn";
  s.activeSeat = 1;
  s.turnDeadline = 6000;
  return s;
}

test("all 28 pairs are independent, including two reserved Jokers in a two-Joker deck", () => {
  let n = 0;
  for (const [i, first] of KINDS.entries()) for (const second of KINDS.slice(i + 1)) {
    const pair: Pick = [first, second];
    const s = pick(pick(start(2, String(n++)), 0, ["startJokers", "draws"]), 1, pair);
    expect(view(s).myTricks?.equipped).toEqual(pair);
    expect(view(s).myPowerUps).toEqual({ draws: +pair.includes("draws"), blockers: +pair.includes("blockers") });
    if (pair.includes("startJokers")) expect(s.seats[1].hand.some(c => c.rank === "JOKER")).toBe(true);
    expect(s.seats[0].hand.some(c => c.rank === "JOKER")).toBe(true);
    const cards = s.seats.flatMap(p => [...p.hand, ...p.faceUp, ...p.hole]).concat(s.drawPile);
    expect(new Set(cards.map(c => c.id)).size).toBe(54);
  }
  expect(n).toBe(28);
});

test("pending choices hide cards, survive reconnect, reject a second reservation and time out safely", () => {
  const s = JSON.parse(JSON.stringify(pick(start(1), 0, ["peek", "startJokers"])));
  expect(view(s).selection).toEqual({ pair: null, ready: 1, reserved: 1 });
  expect(view(s, "a").selection?.pair).toEqual(["peek", "startJokers"]);
  expect(view(s).seats.every(p => !p.hand?.length && !p.faceUp.length)).toBe(true);
  expect(() => pick(s, 1, ["startJokers", "swap"])).toThrow();
  expect(() => pick(s, 0, ["lucky", "retry"])).toThrow();
  expect(() => pick(start(0), 0, ["blockers", "peek"])).toThrow();
  expect(() => play(s, { type: "forceStartSwap" })).toThrow();
  expect(() => play(s, { type: "lockSwap", seat: 1 })).toThrow();
  const dealt = play(s, { type: "resolveDeadline", at: s.turnDeadline });
  expect(view(dealt).myTricks?.equipped).toEqual(["draws", "blockers"]);
  expect(view(dealt, "a").myTricks?.equipped).toEqual(["peek", "startJokers"]);
  expect(dealt.turnDeadline).toBe(0);
});

test("peek and Lucky Draw are private, one-use and seat-bound across reloads", () => {
  const s = turn(["peek", "lucky"]);
  const peek = { type: "trick", seat: 1, move: { kind: "peek", index: 1 }, at: 102 } as const;
  expect(() => play(s, { ...peek, seat: 0 })).toThrow();
  const seen = play(s, peek);
  expect(view(seen).myTricks?.options.known?.card).toEqual(s.seats[1].hole[1]);
  expect(view(seen, "a").myTricks?.options.known).toBeNull();
  expect(() => play(seen, peek)).toThrow();
  const lucky = play(seen, { ...peek, move: { kind: "lucky" } });
  expect(view(lucky, "a").myTricks?.options.choices).toEqual([]);
  expect(view(lucky).myTricks?.options.choices).toHaveLength(3);
  expect(() => play(lucky, { type: "pickUpPile", seat: 1 })).toThrow();
  const chosen = play(JSON.parse(JSON.stringify(lucky)), { ...peek, move: { kind: "choose", index: 2 } });
  expect(chosen.seats[1].hand.at(-1)).toEqual(s.drawPile.at(-3));
  expect(chosen.turnDeadline).toBe(s.turnDeadline);
  const timed = play(lucky, { type: "resolveDeadline", at: 6001 });
  expect(timed.activeSeat).toBe(0);
  expect(timed.seats[1].hand.at(-1)).toEqual(s.drawPile.at(-1));
  expect(view(timed).myTricks?.options.choices).toEqual([]);
});

test("Mulligan and Second Thoughts only swap the owner's cards", () => {
  const s = pick(pick(start(), 0, ["lucky", "peek"]), 1, ["mulligan", "swap"]);
  const trade = { type: "trick", seat: 1, at: 105 } as const;
  const mull = (id: string) => play(s, { ...trade, move: { kind: "mulligan", ids: [id] } });
  expect(() => mull(s.seats[0].hand[0].id)).toThrow();
  const t = mull(s.seats[1].hand[0].id);
  expect(t.seats[1].hand[0]).toEqual(s.drawPile.at(-1));
  t.phase = "turn";
  t.activeSeat = 1;
  const hand = t.seats[1].hand[0], up = t.seats[1].faceUp[0];
  const next = play(t, { ...trade, move: { kind: "swap", hand: hand.id, up: up.id } });
  expect(next.seats[1].hand[0]).toEqual(up);
  expect(next.seats[0]).toEqual(s.seats[0]);
});

test("Second Chance flips the second seat's backup and tracks the first failed card", () => {
  const s = turn(["retry", "swap"]);
  const p = s.seats[1];
  p.hand = []; p.faceUp = [];
  p.hole[0].rank = "4"; p.hole[1].rank = "K";
  s.pile = [{ id: "nine", rank: "9", suit: "H" }];
  const t = play(s, { type: "trick", seat: 1, at: 110, move: { kind: "retry", first: 0, second: 1 } });
  expect(t.seats[1].hole).toEqual([p.hole[0], p.hole[2]]);
  expect(view(t).myTricks?.options.used).toEqual(["retry"]);
});

test("reject malformed and forged choices", () => {
  for (const pair of [[], ["peek"], ["peek", "peek"], ["peek", "bogus"], KINDS]) {
    expect(validateClientAction({ type: "equip", pair })).toBeNull();
  }
  for (const move of [{ kind: "choose", index: -1 }, { kind: "mulligan", ids: ["a", "a"] }, { kind: "used" }]) {
    expect(validateClientAction({ type: "trick", move })).toBeNull();
  }
});

test("visible names are redacted before broadcast and a played Blocker becomes public", () => {
  const s = turn(["peek", "blockers"]);
  expect(publicSeat(s, "a", 1)).toEqual([{ kind: "peek", spent: false }]);
  expect(publicSeat(s, "b", 1)).toContainEqual({ kind: "blockers", spent: false });
  expect(publicSeat(s, "a", 0)).toContainEqual({ kind: "blockers", spent: false });
  expect(publicSeat(s, "b", 0)).toEqual([{ kind: "draws", spent: false }]);
  s.phase = "jokerStandoff";
  s.interrupt = { kind: "joker", chain: [0], deadline: 10000 };
  const t = play(s, { type: "blockJoker", seat: 1, at: 100 });
  expect(publicSeat(t, "a", 1)).toContainEqual({ kind: "blockers", spent: true });
});

test("players see spent names without peek or Lucky Draw card details", () => {
  const s = turn(["peek", "lucky"]);
  const peeked = play(s, { type: "trick", seat: 1, move: { kind: "peek", index: 0 }, at: 103 });
  const revealed = play(peeked, { type: "trick", seat: 1, move: { kind: "lucky" }, at: 104 });
  const chosen = play(revealed, { type: "trick", seat: 1, move: { kind: "choose", index: 1 }, at: 105 });
  const expected = [{ kind: "peek", spent: true }, { kind: "lucky", spent: true }];
  expect(publicSeat(revealed, "a", 1)).toEqual(expected);
  expect(publicSeat(chosen, "a", 1)).toEqual(expected);
  expect(publicSeat(pick(start(), 0, ["startJokers", "peek"]), "b", 0)).toBeUndefined();
  expect(publicSeat(turn(["startJokers", "peek"]), "a", 1)).toContainEqual({ kind: "startJokers", spent: true });
});

function publicSeat(state: GameState, viewer: string, seat: number) {
  return (view(state, viewer).seats[seat] as import("../visibleTricks").TrickSeat).visibleTricks;
}
