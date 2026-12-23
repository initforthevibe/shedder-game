import type { GameEvent } from "@/engine/types";
import type { GameView } from "@/engine/view";

/** How long a seat's "Skipped" banner shows, in ms. A new skip of the same seat restarts it. */
export const SKIPPED_BANNER_MS = 2000;

/** Next seat from `from` that is not out, in `direction` (the engine's nextActiveSeatFrom). */
function nextSeat(view: GameView, from: number, direction: 1 | -1): number {
  const n = view.seats.length;
  let i = from;
  for (let step = 0; step < n; step++) {
    i = (i + direction + n) % n;
    if (!view.seats[i]?.out) return i;
  }
  return from;
}

/**
 * The seats a batch of events skipped by an 8, in skip order (empty when nothing was skipped).
 * Only 8s count (owner's rule, 2026-11-15): the engine also skips the would-be eater when a last
 * joker is thrown out on an empty table, and that shows no pill.
 *
 * The engine emits `{ type: "PLAYERS_SKIPPED", count }` (an 8 with `skip8`, one per 8 played, so a
 * counter-eight too; and 1 for the seat after a joker thrown out on an empty table) and then moves
 * the turn one seat on from the player who played, and one more per skip (src/engine/apply.ts).
 * This copies that walk: from the player, step once and record the seat, `count` times; the turn
 * lands on the seat after that. The player who played and the seat that ends up with the turn are
 * never named, so with two players two 8s skip nobody (the turn comes back to the same opponent),
 * and three 8s among three players name only the seat that really loses its turn.
 *
 * A batch can hold several moves (live broadcasts released together are joined into one list), so
 * each PLAYERS_SKIPPED walks from the latest PLAYED seat before it, in the direction that move used:
 * the view's direction, flipped once for every DIRECTION_REVERSED later in the batch. Out seats are
 * read from the view.
 *
 * The view should be the one the batch belongs to (live games now deliver it that way, practice too).
 * The view from before the move gives the same seats unless that move also reversed (reverse on
 * doubles with two 8s), the one known exception.
 */
export function skippedSeats(events: GameEvent[], view: GameView): number[] {
  const n = view.seats.length;
  if (n === 0) return [];
  const reversalsAfter = (index: number) =>
    events.slice(index + 1).filter((e) => e.type === "DIRECTION_REVERSED").length;

  const seats: number[] = [];
  let actor: number | null = null;
  let actorPlayedJoker = false;
  events.forEach((e, index) => {
    if (e.type === "PLAYED") {
      actor = e.seat;
      actorPlayedJoker = e.cards.some((c) => c.rank === "JOKER");
    }
    if (e.type !== "PLAYERS_SKIPPED" || e.count <= 0) return;
    if (actorPlayedJoker) return; // the last-joker skip: not an 8, no pill
    const from = actor ?? view.activeSeat;
    if (from < 0 || from >= n) return;
    const direction = (reversalsAfter(index) % 2 === 1 ? -view.direction : view.direction) as 1 | -1;
    const walked: number[] = [];
    let cur = nextSeat(view, from, direction);
    for (let k = 0; k < e.count; k++) {
      walked.push(cur);
      cur = nextSeat(view, cur, direction);
    }
    for (const s of walked) {
      if (s !== from && s !== cur && !seats.includes(s)) seats.push(s);
    }
  });
  // Never on the player who is now on the clock (a seat skipped early in a joined batch can have
  // the turn by its end).
  return seats.filter((s) => s !== view.activeSeat);
}
