import { powerOf } from "@/engine/powers";
import type { GameEvent } from "@/engine/types";
import type { GameView } from "@/engine/view";
import { SPECIAL_ACCENT } from "./cardAccents";

export interface Callout {
  text: string;
  accent: string;
  /** Seats that see the BIG banner. "global" = nobody (small toast for all). */
  targets: number[] | "global";
}

const CHAOS = "#E8372A";
const REVERSE_ACCENT = "#8b5cf6";
const COUNTER_GREEN = "#34d399";

/** Next non-out seat from `from` in the view's current direction. */
function nextActiveSeat(view: GameView, from: number): number {
  const n = view.seats.length;
  let i = from;
  for (let step = 0; step < n; step++) {
    i = (i + view.direction + n) % n;
    if (!view.seats[i]?.out) return i;
  }
  return from;
}

/** The next `count` non-out seats from `from` in the current direction.
 *  Stops if the walk wraps back to the actor — you can't skip yourself. */
function skippedSeats(view: GameView, from: number, count: number): number[] {
  const n = view.seats.length;
  const seats: number[] = [];
  let i = from;
  for (let step = 0; step < n && seats.length < count; step++) {
    i = (i + view.direction + n) % n;
    if (i === from) break;
    if (!view.seats[i]?.out) seats.push(i);
  }
  return seats;
}

/**
 * The single highest-priority action-card call-out for an event batch, or null.
 * `targets` lists the seats the action happened TO (they see the big banner);
 * "global" means nobody is a receiver (small toast for everyone).
 *
 * Interrupt callouts (STOLEN/COUNTERED/TAX) carry no derivable receiver, so they
 * are "global" — and are checked before the burn guard so a four-of-a-kind
 * counter still calls out. Burn otherwise owns its own flash and suppresses the
 * quick callout. Config-gated: a call-out appears only when its card rule is on.
 */
export function actionCalloutFor(events: GameEvent[], view: GameView): Callout | null {
  const config = view.config;

  if (events.some((e) => e.type === "TURN_STOLEN")) {
    return { text: "STOLEN!", accent: CHAOS, targets: "global" };
  }
  if (events.some((e) => e.type === "COUNTER_EIGHT")) {
    return { text: "COUNTERED!", accent: COUNTER_GREEN, targets: "global" };
  }
  if (events.some((e) => e.type === "TAX_FORFEITED")) {
    return { text: "TAX FORFEITED ⏱", accent: CHAOS, targets: "global" };
  }

  if (events.some((e) => e.type === "PILE_BURNED")) return null;

  const played = events.find(
    (e): e is Extract<GameEvent, { type: "PLAYED" }> => e.type === "PLAYED",
  );
  const actor = played?.seat ?? view.activeSeat;

  if (events.some((e) => e.type === "DIRECTION_REVERSED")) {
    return { text: "REVERSE", accent: REVERSE_ACCENT, targets: [nextActiveSeat(view, actor)] };
  }
  const skip = events.find(
    (e): e is Extract<GameEvent, { type: "PLAYERS_SKIPPED" }> => e.type === "PLAYERS_SKIPPED",
  );
  if (skip) {
    return { text: "SKIP", accent: SPECIAL_ACCENT["8"]!, targets: skippedSeats(view, actor, skip.count) };
  }

  const rank = played?.cards[0]?.rank;
  const next = [nextActiveSeat(view, actor)];
  // By power, wherever it sits; the accent stays the power's own colour (its standard rank's).
  const power = rank ? powerOf(rank, config) : null;
  if (power === "reset") return { text: "RESET", accent: SPECIAL_ACCENT["2"]!, targets: next };
  if (power === "mirror") return { text: "MIRROR", accent: SPECIAL_ACCENT["5"]!, targets: next };
  if (power === "under") return { text: "LOWER", accent: SPECIAL_ACCENT["7"]!, targets: next };

  return null;
}
