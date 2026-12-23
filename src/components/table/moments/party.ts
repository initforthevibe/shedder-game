import type { GameEvent } from "@/engine/types";

/**
 * The party blower ("birthday horn") decisions (pure). Every player who goes out (first, second or
 * third place) hears it once, on their own device only. Nobody else hears anything when someone
 * else goes out. The last place is the shithead and hears the shithead sound instead.
 */

/**
 * True only on the render where the party blower should start on MY device: I was just added to
 * the finishing order in any place but last. A reload (the list did not change), a round change
 * (full list to empty), someone else going out (even the winner), me being last (that is
 * `lostNow`) and spectators all give false. When my exit comes from my own last-card showdown
 * with an "out" result, its pay-off plays the sound, so the change in the list must not
 * (`showdownOutIds`); another player's showdown, or my own "eat", never silences my exit.
 */
export function partyNow(input: {
  prevFinished: readonly string[];
  finished: readonly string[];
  myId: string | null;
  playerCount: number;
  /** Player ids whose exit comes from a last-card showdown whose result is "out" (its pay-off plays the sound for the flipper). */
  showdownOutIds: readonly string[];
}): boolean {
  const { prevFinished, finished, myId, playerCount, showdownOutIds } = input;
  if (myId === null) return false;
  if (finished.length >= playerCount && finished[finished.length - 1] === myId) return false;
  // My own exit, in any place but last: unless it was my own "out" showdown.
  return !prevFinished.includes(myId) && finished.includes(myId) && !showdownOutIds.includes(myId);
}

/**
 * Whether an event batch explains a change of the finishing list (a player went out, or the game
 * finished). The party blower and the shithead reveal need it: a view that changed without its
 * batch (a refetch after a long absence) must play nothing.
 */
export function exitInBatch(events: readonly GameEvent[]): boolean {
  return events.some((e) => e.type === "PLAYER_OUT" || e.type === "GAME_FINISHED");
}

/**
 * Whether an exit batch is still news to the table: it puts out someone who is not yet in the
 * finishing list the table has already seen (`seen`). A batch that arrives later than the hold
 * window, after the view already showed the exit, is not an exit half any more: it must neither
 * wait for a list change that will not come nor mute its own batch sound. `seatPlayerIds` maps a
 * PLAYER_OUT seat to its player; an unknown seat counts as news.
 */
export function exitBatchIsNew(
  events: readonly GameEvent[],
  seen: readonly string[],
  seatPlayerIds: readonly (string | null)[],
): boolean {
  return events.some((e) => {
    if (e.type === "PLAYER_OUT") {
      const id = seatPlayerIds[e.seat] ?? null;
      return id === null || !seen.includes(id);
    }
    if (e.type === "GAME_FINISHED") return e.results.some((r) => !seen.includes(r.playerId));
    return false;
  });
}

/**
 * Whether this batch holds MY exit (my PLAYER_OUT, or the game finishing with me as the
 * shithead). Only then may the batch sound wait for my party blower or reveal; another player's
 * exit never does, so its wow or boom still plays when the halves are split.
 */
export function myExitInBatch(events: readonly GameEvent[], mySeat: number | null, myId: string | null): boolean {
  return events.some(
    (e) =>
      (e.type === "PLAYER_OUT" && mySeat !== null && e.seat === mySeat) ||
      (e.type === "GAME_FINISHED" && myId !== null && e.results.some((r) => r.playerId === myId && r.wasShithead)),
  );
}

/**
 * Whether a showdown pay-off plays the party blower on this device: only the flipper's own
 * successful flip. Watchers hear the drum roll during the suspense and nothing at the pay-off.
 * A failed flip never does (that is the wrong-card sound).
 */
export function showdownParty(input: { result: "out" | "eat"; mine: boolean }): boolean {
  return input.result === "out" && input.mine;
}

type SeatCards = { playerId: string | null; handCount: number; faceUpCount: number; holeCount: number };

/**
 * True while the party blower file may be needed soon: I am still in and my own seat is close to
 * going out: no hand cards and at most three cards left on the table (face-up plus face-down), or
 * nothing on the table, the draw pile empty (`drawCount`, when known) and at most three hand cards
 * (going out from the hand).
 */
export function shouldWarmParty(input: {
  seats: readonly SeatCards[];
  finished: readonly string[];
  myId: string | null;
  playing: boolean;
  /** Cards left in the draw pile; leave out when unknown (then only the table-cards rule applies). */
  drawCount?: number;
}): boolean {
  const { seats, finished, myId, playing, drawCount } = input;
  if (!playing || myId === null) return false;
  const close = (s: SeatCards) =>
    s.playerId !== null &&
    !finished.includes(s.playerId) &&
    ((s.handCount === 0 && s.faceUpCount + s.holeCount <= 3) ||
      (drawCount === 0 && s.faceUpCount + s.holeCount === 0 && s.handCount <= 3));
  return seats.some((s) => s.playerId === myId && close(s));
}
