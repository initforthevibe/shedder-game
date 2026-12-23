import type { Card, GameEvent } from "@/engine/types";
import { faceString } from "../parts-helpers";
import {
  NO_GHOSTS,
  OWN_MOVE_TIMEOUT_MS,
  ghostsReducer,
  landingIds,
  waitingCardIds,
  type Ghost,
  type GhostAction,
} from "./flightGhosts";
import {
  EAT_AFTER_PLAY_MS,
  EAT_FLIGHT_MS,
  EAT_STAGGER_MS,
  flightPlan,
  ownFlightPlan,
  planEatFlights,
  shownCardIds,
  type EatFlight,
  type Flight,
} from "./flightPlan";

/** A card-sized spot on the screen (centre and width), in viewport pixels. */
export type Spot = { x: number; y: number; w: number };
/** The pile: its centre and size, in viewport pixels. */
export type PileBox = { x: number; y: number; w: number; h: number };

/** What the renderer needs to draw one ghost (measured once, when the flight starts). */
export type FlightGeo = {
  faces: string[];
  faceDown: boolean;
  /** One start spot per card (capped), same order as `faces`. */
  from: Spot[];
  to: PileBox;
  delayMs: number;
  /** A start that is not a card of yours (an avatar): the ghost fades in while it grows. */
  fadeIn: boolean;
  /** An eat flight (DEV-581): the face-down stack leaves the pile for `target` instead of arriving at it. */
  eat?: { target: Spot; durationMs: number; staggerMs: number };
};

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function spotOf(el: Element | null): Spot | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
}

function pileBox(): PileBox | null {
  const el = document.querySelector("[data-pile]");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}

const cssId = (id: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id);

/**
 * Measure a flight: where each card starts and where the pile is. Returns null when anything is
 * missing (a card or seat not on screen), so the flight is simply skipped, never an error.
 * `sources` are the elements of your own cards, to hide while their ghost is up.
 */
function measure(flight: Flight, startAt?: Spot | null): { geo: FlightGeo; sources: HTMLElement[] } | null {
  const to = pileBox();
  if (!to) return null;
  const sources: HTMLElement[] = [];
  let from: Spot[] = [];
  let fadeIn = false;
  if (flight.fromKind === "seat") {
    const spot = spotOf(document.querySelector(`[data-seat-slot="${flight.fromSeat}"] [data-seat-avatar]`));
    if (!spot) return null;
    from = flight.cards.map(() => ({ ...spot, w: Math.min(spot.w, to.w * 0.6) }));
    fadeIn = true;
  } else {
    const found = flight.cards.map((c) => document.querySelector<HTMLElement>(`[data-card-id="${cssId(c.id)}"]`));
    const fallback = spotOf(document.querySelector("[data-tip-target='hand']"));
    from = [];
    for (const el of found) {
      const s = startAt ?? spotOf(el) ?? spotOf(found.find((e) => e !== null) ?? null) ?? fallback;
      if (!s) return null;
      from.push(s);
      if (el) sources.push(el);
    }
  }
  return {
    geo: { faces: flight.cards.map(faceString), faceDown: flight.faceDown, from, to, delayMs: flight.delayMs, fadeIn },
    sources,
  };
}

/** The face-down stack of an eat flight, measured: from the pile to the eater. Null when the pile or the target is not on screen. */
function measureEat(flight: EatFlight): FlightGeo | null {
  const pile = pileBox();
  if (!pile) return null;
  const avatar = spotOf(document.querySelector(`[data-seat-slot="${flight.seat}"] [data-seat-avatar]`));
  const target = flight.toKind === "hand" ? (spotOf(document.querySelector("[data-tip-target='hand']")) ?? avatar) : avatar;
  if (!target) return null;
  const start: Spot = { x: pile.x, y: pile.y, w: pile.w };
  return {
    faces: Array.from({ length: flight.cards }, () => "2♠"),
    faceDown: true,
    from: Array.from({ length: flight.cards }, () => start),
    to: pile,
    delayMs: flight.delayMs,
    fadeIn: false,
    eat: { target, durationMs: EAT_FLIGHT_MS, staggerMs: EAT_STAGGER_MS },
  };
}

/**
 * The card flight store: the ghosts (a `ghostsReducer` state), their measured geometry, the bounded
 * waits and the hidden source cards. It is an external store (`useSyncExternalStore` in
 * `CardFlights`) so effects and event handlers drive it without React state. Everything it does
 * is visual: it never changes the game or the view. Each method is safe to call whatever the DOM
 * looks like; a missing rectangle means no flight.
 */
export function createFlightController() {
  let ghosts: Ghost[] = NO_GHOSTS;
  let landing: ReadonlySet<string> = new Set();
  const geo = new Map<string, FlightGeo>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const hidden = new Map<string, HTMLElement[]>();
  const listeners = new Set<() => void>();
  let counter = 0;

  const restore = (id: string) => {
    for (const el of hidden.get(id) ?? []) el.style.visibility = "";
    hidden.delete(id);
  };

  function dispatch(action: GhostAction) {
    const next = ghostsReducer(ghosts, action);
    if (next === ghosts) return;
    ghosts = next;
    landing = landingIds(ghosts);
    const live = new Set(ghosts.map((g) => g.id));
    for (const id of [...geo.keys()]) {
      if (live.has(id)) continue;
      geo.delete(id);
      const t = timers.get(id);
      if (t) clearTimeout(t);
      timers.delete(id);
      restore(id);
    }
    listeners.forEach((l) => l());
  }

  function begin(flight: Flight, own: boolean, startAt?: Spot | null) {
    const m = measure(flight, startAt);
    if (!m) return;
    const id = `${own ? "own" : "fl"}-${++counter}`;
    geo.set(id, m.geo);
    if (own) {
      for (const el of m.sources) el.style.visibility = "hidden";
      hidden.set(id, m.sources);
      timers.set(id, setTimeout(() => dispatch({ type: "timeout", id }), OWN_MOVE_TIMEOUT_MS));
    }
    dispatch({ type: "start", id, cardIds: flight.cards.map((c) => c.id), own, viewShown: !own });
    if (!ghosts.some((g) => g.id === id)) geo.delete(id);
  }

  function beginEat(flight: EatFlight) {
    const g = measureEat(flight);
    if (!g) return;
    const id = `eat-${++counter}`;
    geo.set(id, g);
    // Synthetic ids: no card waits for the view; the ghost is removed when its last card lands.
    dispatch({ type: "start", id, cardIds: g.faces.map((_, i) => `${id}-${i}`), own: false, viewShown: true });
    if (!ghosts.some((x) => x.id === id)) geo.delete(id);
  }

  return {
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    getGhosts: () => ghosts,
    getLanding: () => landing,
    geoOf: (id: string) => geo.get(id),
    dispatch,
    /** You pressed Play (or dropped a dragged card): fly the cards to the pile now, before the server answers. */
    startOwn(input: { cards: Card[]; handIds: ReadonlySet<string>; mySeat: number; fromDrag?: boolean }) {
      const flight = ownFlightPlan({ ...input, reducedMotion: prefersReducedMotion() });
      // A drop starts where the dragged card was let go (the drag ghost), not back at the hand.
      if (flight) begin(flight, true, input.fromDrag ? spotOf(document.querySelector("[data-drag-card]")) : null);
    },
    /** A new event batch was delivered with its view: fly the plays that did not come from your Play key. */
    startBatch(input: { events: GameEvent[]; mySeat: number | null; suppressed: boolean }) {
      const covered = new Set<string>();
      for (const g of ghosts) if (g.own) for (const cid of g.cardIds) covered.add(cid);
      const flights = flightPlan({ ...input, reducedMotion: prefersReducedMotion(), coveredIds: covered });
      for (const f of flights) begin(f, false);
      // The pile leaves for the player who takes it, after a play of the same batch (or your own) has landed.
      const lead = flights.length > 0 || ghosts.some((g) => g.own) ? EAT_AFTER_PLAY_MS : 0;
      const eat = planEatFlights({ ...input, reducedMotion: prefersReducedMotion(), leadMs: lead });
      if (eat) beginEat(eat);
    },
    /** The view changed: tell the ghosts waiting for it which of their cards it now shows. */
    viewChanged(pileIds: ReadonlySet<string>, ownZoneIds: ReadonlySet<string>) {
      const waiting = waitingCardIds(ghosts);
      if (waiting.length === 0) return;
      dispatch({ type: "viewShowsCards", shownIds: shownCardIds(waiting, pileIds, ownZoneIds) });
    },
    /** The send failed: your pending ghosts fly back. */
    refused: () => dispatch({ type: "refused" }),
    /** Unmount: nothing left behind, every hidden card visible again. */
    dispose() {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      for (const id of [...hidden.keys()]) restore(id);
      geo.clear();
      if (ghosts !== NO_GHOSTS) {
        ghosts = NO_GHOSTS;
        landing = new Set();
        listeners.forEach((l) => l());
      }
    },
  };
}

export type FlightController = ReturnType<typeof createFlightController>;
