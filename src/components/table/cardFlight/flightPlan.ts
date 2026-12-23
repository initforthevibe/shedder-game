import type { Card, GameEvent } from "@/engine/types";

/**
 * Card flight (DEV-542, DEV-557 step 5), the pure planner: which cards fly where. It measures
 * nothing and draws nothing; `flightController.ts` turns a plan into rectangles and `CardFlights`
 * draws it. Spec: docs/superpowers/specs/2026-11-18-card-flight-design.md.
 */

/** At most this many cards of one play fly (a four of a kind is four; a long run shows the first four). */
export const MAX_FLIGHT_CARDS = 4;
/** At most this many flights from one event batch (a pile of counters is not a firework show). */
export const MAX_FLIGHTS_PER_BATCH = 3;
/** Later events of one batch start this much later, so two plays in one batch read as two. */
export const FLIGHT_BATCH_STAGGER_MS = 140;

/** Where a flight starts. `hand` and `table` are your own cards; `seat` is an opponent's avatar. */
export type FlightFrom = "hand" | "table" | "seat";

export type Flight = {
  /** Stable within a plan: the event index, or "own". */
  key: string;
  /** The cards that fly (capped); a blind play's card is face down. */
  cards: Card[];
  fromKind: FlightFrom;
  /** The seat the cards come from (a seat flight; also set for your own batch flights). */
  fromSeat: number;
  /** The mystery card: drawn face down, nothing is revealed by the flight. */
  faceDown: boolean;
  /** Every flight ends on the pile. */
  toPile: true;
  delayMs: number;
};

/** Your own press of Play: the cards come from the hand, or from your table cards once the hand is empty. */
export function ownFlightPlan(input: {
  cards: Card[];
  /** Ids of the cards in your hand; a play of anything else comes from your face-up cards. */
  handIds: ReadonlySet<string>;
  mySeat: number;
  reducedMotion: boolean;
}): Flight | null {
  const { cards, handIds, mySeat, reducedMotion } = input;
  if (reducedMotion || cards.length === 0) return null;
  const fromHand = cards.some((c) => handIds.has(c.id));
  return {
    key: "own",
    cards: cards.slice(0, MAX_FLIGHT_CARDS),
    fromKind: fromHand ? "hand" : "table",
    fromSeat: mySeat,
    faceDown: false,
    toPile: true,
    delayMs: 0,
  };
}

/**
 * The flights an event batch starts for plays you did not just make with Play. Nothing when:
 * reduced motion is on; `suppressed` (a held view, a last-card showdown or a burn moment owns the
 * display); or the batch burns the pile (the burn moment owns burns).
 * A PLAYED event whose cards are in `coveredIds` is your own flight already running. Your own mystery
 * card is left to the reveal sticker; someone else's flies face down from their seat.
 */
export function flightPlan(input: {
  events: GameEvent[];
  mySeat: number | null;
  reducedMotion: boolean;
  suppressed: boolean;
  coveredIds: ReadonlySet<string>;
}): Flight[] {
  const { events, mySeat, reducedMotion, suppressed, coveredIds } = input;
  if (reducedMotion || suppressed) return [];
  if (events.some((e) => e.type === "PILE_BURNED")) return [];
  const flights: Flight[] = [];
  events.forEach((e, i) => {
    if (e.type !== "PLAYED" || e.cards.length === 0) return;
    if (flights.length >= MAX_FLIGHTS_PER_BATCH) return;
    const mine = e.seat === mySeat;
    if (mine && e.blind) return;
    if (e.cards.some((c) => coveredIds.has(c.id))) return;
    flights.push({
      key: `ev${i}`,
      cards: e.cards.slice(0, MAX_FLIGHT_CARDS),
      // Your own play that did not come from the Play key (a steal, a counter) starts from your hand.
      fromKind: mine ? "hand" : "seat",
      fromSeat: e.seat,
      faceDown: e.blind === true,
      toPile: true,
      delayMs: flights.length * FLIGHT_BATCH_STAGGER_MS,
    });
  });
  return flights;
}

/** Eating the pile (DEV-581): a stack of face-down cards flies from the pile to the eater. */
export const EAT_MAX_CARDS = 5;
export const EAT_MIN_CARDS = 2;
/** BLIND_FLIP_FAILED carries no pile size: show a stack of this many. */
export const EAT_UNKNOWN_COUNT = 3;
export const EAT_FLIGHT_MS = 420;
export const EAT_STAGGER_MS = 60;
/** A play flight of the same batch (a misplay) lands first: the stack leaves the pile after this. */
export const EAT_AFTER_PLAY_MS = 360;

export type EatFlight = {
  /** The seat that takes the pile. */
  seat: number;
  /** Your own hand row (the eater is your seat), or that seat's avatar. */
  toKind: "hand" | "seat";
  /** How many face-down ghosts fly. */
  cards: number;
  delayMs: number;
};

/**
 * The stack an event batch flies to the player who takes the pile, or null. Only the first eat of a
 * batch flies. A slap penalty hands over one card, not the pile, so it never flies. Nothing under
 * reduced motion, when `suppressed`, or for a batch that burns the pile. `leadMs` waits for a play
 * flight of the same batch (a misplay) to land first.
 */
export function planEatFlights(input: {
  events: GameEvent[];
  mySeat: number | null;
  reducedMotion: boolean;
  suppressed: boolean;
  leadMs?: number;
}): EatFlight | null {
  const { events, mySeat, reducedMotion, suppressed, leadMs = 0 } = input;
  if (reducedMotion || suppressed) return null;
  if (events.some((e) => e.type === "PILE_BURNED")) return null;
  for (const e of events) {
    let seat: number;
    let count: number;
    if (e.type === "PICKED_UP" || e.type === "MISPLAY_EATEN") {
      seat = e.seat;
      count = e.count;
    } else if (e.type === "JOKER_EATEN") {
      seat = e.victimSeat;
      count = e.count;
    } else if (e.type === "BLIND_FLIP_FAILED") {
      seat = e.seat;
      count = EAT_UNKNOWN_COUNT;
    } else continue;
    if (!Number.isInteger(seat) || seat < 0 || !(count > 0)) return null;
    return {
      seat,
      toKind: seat === mySeat ? "hand" : "seat",
      cards: Math.max(EAT_MIN_CARDS, Math.min(EAT_MAX_CARDS, count)),
      delayMs: Math.max(0, leadMs),
    };
  }
  return null;
}

/**
 * Which of these card ids does the view already show as played: on the pile, or no longer among
 * your hand and face-up cards. The ghost of your own play is removed once all its cards are here.
 */
export function shownCardIds(
  ids: Iterable<string>,
  pileIds: ReadonlySet<string>,
  ownZoneIds: ReadonlySet<string>,
): Set<string> {
  const out = new Set<string>();
  for (const id of ids) if (pileIds.has(id) || !ownZoneIds.has(id)) out.add(id);
  return out;
}
