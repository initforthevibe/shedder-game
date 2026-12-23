import { expect, test } from "vitest";
import type { Card, GameEvent } from "@/engine/types";
import {
  EAT_AFTER_PLAY_MS,
  EAT_MAX_CARDS,
  EAT_MIN_CARDS,
  EAT_UNKNOWN_COUNT,
  planEatFlights,
  FLIGHT_BATCH_STAGGER_MS,
  MAX_FLIGHTS_PER_BATCH,
  MAX_FLIGHT_CARDS,
  flightPlan,
  ownFlightPlan,
  shownCardIds,
} from "../cardFlight/flightPlan";

const c = (id: string, rank: Card["rank"] = "5"): Card => ({ id, rank, suit: "H" });
const played = (seat: number, ids: string[], blind = false): GameEvent => ({
  type: "PLAYED",
  seat,
  cards: ids.map((i) => c(i)),
  ...(blind ? { blind: true } : {}),
});
const base = { mySeat: 0, reducedMotion: false, suppressed: false, coveredIds: new Set<string>() };

test("another seat's play flies from that seat to the pile", () => {
  const f = flightPlan({ ...base, events: [played(2, ["a"])] });
  expect(f).toHaveLength(1);
  expect(f[0]).toMatchObject({ fromKind: "seat", fromSeat: 2, faceDown: false, toPile: true, delayMs: 0 });
  expect(f[0].cards.map((x) => x.id)).toEqual(["a"]);
});

test("a blind play from another seat flies face down", () => {
  const f = flightPlan({ ...base, events: [played(1, ["m"], true)] });
  expect(f[0]).toMatchObject({ fromKind: "seat", faceDown: true });
});

test("your own mystery card is left to the reveal sticker", () => {
  expect(flightPlan({ ...base, events: [played(0, ["m"], true)] })).toEqual([]);
});

test("your own play without a running flight (a steal, a counter) starts from your hand", () => {
  const f = flightPlan({ ...base, events: [played(0, ["a"])] });
  expect(f[0]).toMatchObject({ fromKind: "hand", fromSeat: 0 });
});

test("a play your own flight already covers is not flown twice", () => {
  const f = flightPlan({ ...base, events: [played(0, ["a", "b"])], coveredIds: new Set(["b"]) });
  expect(f).toEqual([]);
});

test("a burn batch starts no flight (the burn moment owns it)", () => {
  const events: GameEvent[] = [played(2, ["t"]), { type: "PILE_BURNED", bySeat: 2 }];
  expect(flightPlan({ ...base, events })).toEqual([]);
});

test("a suppressed batch (held view, showdown, burn moment) starts no flight", () => {
  expect(flightPlan({ ...base, suppressed: true, events: [played(2, ["a"])] })).toEqual([]);
});

test("reduced motion returns none, for a batch and for your own play", () => {
  expect(flightPlan({ ...base, reducedMotion: true, events: [played(2, ["a"])] })).toEqual([]);
  expect(ownFlightPlan({ cards: [c("a")], handIds: new Set(["a"]), mySeat: 0, reducedMotion: true })).toBeNull();
});

test("more than four cards fly as four", () => {
  const ids = ["a", "b", "c", "d", "e", "f"];
  const f = flightPlan({ ...base, events: [played(3, ids)] });
  expect(f[0].cards).toHaveLength(MAX_FLIGHT_CARDS);
  const own = ownFlightPlan({ cards: ids.map((i) => c(i)), handIds: new Set(ids), mySeat: 0, reducedMotion: false });
  expect(own?.cards).toHaveLength(MAX_FLIGHT_CARDS);
});

test("several plays in one batch are staggered and capped", () => {
  const events = [1, 2, 3, 1, 2].map((s, i) => played(s, [`x${i}`]));
  const f = flightPlan({ ...base, events });
  expect(f).toHaveLength(MAX_FLIGHTS_PER_BATCH);
  expect(f.map((x) => x.delayMs)).toEqual([0, FLIGHT_BATCH_STAGGER_MS, 2 * FLIGHT_BATCH_STAGGER_MS]);
});

test("events that are not plays start nothing", () => {
  expect(flightPlan({ ...base, events: [{ type: "PILE_PICKED_UP", seat: 1, count: 3 } as unknown as GameEvent] })).toEqual([]);
});

test("your own play comes from the hand, or from the table cards when the hand has none of them", () => {
  const hand = new Set(["h1"]);
  expect(ownFlightPlan({ cards: [c("h1")], handIds: hand, mySeat: 0, reducedMotion: false })?.fromKind).toBe("hand");
  expect(ownFlightPlan({ cards: [c("f1")], handIds: hand, mySeat: 0, reducedMotion: false })?.fromKind).toBe("table");
  expect(ownFlightPlan({ cards: [], handIds: hand, mySeat: 0, reducedMotion: false })).toBeNull();
});

test("shownCardIds: on the pile, or gone from your own cards; still in your hand is not shown", () => {
  const shown = shownCardIds(["a", "b", "c"], new Set(["a"]), new Set(["c"]));
  expect([...shown].sort()).toEqual(["a", "b"]);
});

// Eating the pile (DEV-581)
const eatBase = { mySeat: 0, reducedMotion: false, suppressed: false };
const pickUp = (seat: number, count: number): GameEvent => ({ type: "PICKED_UP", seat, count });

test("PICKED_UP of another seat flies a stack to that seat's avatar", () => {
  expect(planEatFlights({ ...eatBase, events: [pickUp(2, 4)] })).toEqual({ seat: 2, toKind: "seat", cards: 4, delayMs: 0 });
});

test("your own pick-up flies to your hand", () => {
  expect(planEatFlights({ ...eatBase, events: [pickUp(0, 3)] })).toMatchObject({ seat: 0, toKind: "hand", cards: 3 });
});

test("a misplay, a joker eaten and a failed blind flip all fly", () => {
  expect(planEatFlights({ ...eatBase, events: [{ type: "MISPLAY_EATEN", seat: 1, rank: "3", count: 3 }] })).toMatchObject({ seat: 1, cards: 3 });
  expect(planEatFlights({ ...eatBase, events: [{ type: "JOKER_EATEN", victimSeat: 3, count: 6 }] })).toMatchObject({ seat: 3, toKind: "seat", cards: EAT_MAX_CARDS });
  expect(planEatFlights({ ...eatBase, events: [{ type: "BLIND_FLIP_FAILED", seat: 0, card: c("x") }] })).toMatchObject({ seat: 0, toKind: "hand", cards: EAT_UNKNOWN_COUNT });
});

test("a timed-out turn flies through its PICKED_UP, and alone it flies nothing", () => {
  const timedOut: GameEvent = { type: "TURN_TIMED_OUT", seat: 1 };
  expect(planEatFlights({ ...eatBase, events: [timedOut, pickUp(1, 2)] })).toMatchObject({ seat: 1 });
  expect(planEatFlights({ ...eatBase, events: [timedOut] })).toBeNull();
});

test("the stack size scales with the pile: at least 2, at most 5", () => {
  const n = (count: number) => planEatFlights({ ...eatBase, events: [pickUp(1, count)] })?.cards;
  expect(n(1)).toBe(EAT_MIN_CARDS);
  expect(n(2)).toBe(2);
  expect(n(4)).toBe(4);
  expect(n(5)).toBe(5);
  expect(n(30)).toBe(EAT_MAX_CARDS);
});

test("a slap penalty hands over one card and never flies a stack", () => {
  expect(planEatFlights({ ...eatBase, events: [{ type: "SLAP_PENALTY", seat: 1 }] })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [{ type: "SLAP_PENALTY", seat: 1, from: "burned" }] })).toBeNull();
});

test("nothing for a batch without an eat, an empty pile or an unknown seat", () => {
  expect(planEatFlights({ ...eatBase, events: [played(1, ["a"])] })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [] })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [pickUp(1, 0)] })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [pickUp(-1, 3)] })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [pickUp(NaN, 3)] })).toBeNull();
});

test("several eats in one batch fly only the first", () => {
  const events: GameEvent[] = [{ type: "MISPLAY_EATEN", seat: 2, rank: "3", count: 3 }, pickUp(1, 5)];
  expect(planEatFlights({ ...eatBase, events })).toMatchObject({ seat: 2, cards: 3 });
});

test("suppression: reduced motion, held views and showdowns, and a burn batch", () => {
  const events = [pickUp(1, 3)];
  expect(planEatFlights({ ...eatBase, events, reducedMotion: true })).toBeNull();
  expect(planEatFlights({ ...eatBase, events, suppressed: true })).toBeNull();
  expect(planEatFlights({ ...eatBase, events: [...events, { type: "PILE_BURNED", bySeat: 1 }] })).toBeNull();
});

test("a spectator (no seat) sees every eater at a seat", () => {
  expect(planEatFlights({ ...eatBase, mySeat: null, events: [pickUp(0, 3)] })?.toKind).toBe("seat");
});

test("leadMs waits for a play of the same batch to land", () => {
  const events: GameEvent[] = [played(1, ["a"]), { type: "MISPLAY_EATEN", seat: 1, rank: "3", count: 2 }];
  expect(planEatFlights({ ...eatBase, leadMs: EAT_AFTER_PLAY_MS, events })?.delayMs).toBe(EAT_AFTER_PLAY_MS);
});
