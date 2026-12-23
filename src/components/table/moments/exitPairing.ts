/**
 * Pairs the two halves of an exit - the change of the finishing list (from the view) and the
 * batch that explains it (a PLAYER_OUT / GAME_FINISHED in the events) - when they land in
 * different renders, so the party blower, the shithead reveal and the confetti all follow ONE
 * decision per exit. The caller clears the pending state after `HELD_EVENTS_TIMEOUT_MS` (a timer
 * callback), which is the window: a half that never gets its other half within it decides
 * nothing, so a view that changed alone (a refetch after a long absence) stays silent.
 *
 * - paired in one render: decided at once
 * - list change first: remembered; decided when a batch arrives
 * - batch first: counted; decided when the list changes
 * Each exit decides exactly once; two list changes before their batch merge into one decision.
 * A batch that arrives together with a list change decides on that change alone: an older held
 * change is dropped, never merged in.
 */
export type ExitLists = { prev: readonly string[]; finished: readonly string[] };
export type ExitPending = { view: ExitLists | null; batches: number };

/** The empty state. `exitStep` returns this same object when nothing is pending. */
export const NO_PENDING: ExitPending = { view: null, batches: 0 };

export function exitStep(
  pending: ExitPending,
  change: ExitLists | null,
  batchExit: boolean,
): { next: ExitPending; decide: ExitLists | null } {
  // Fold an earlier, still undecided list change into this one.
  const merged: ExitLists | null = change ? (pending.view ? { prev: pending.view.prev, finished: change.finished } : change) : null;

  // Both halves in this render: decide on THIS render's lists and drop an older held change. A
  // list change seen without its batch (a tab returned to after someone won) is held; folding it in
  // here would decide a live exit against the old list and replay that earlier win's sound/confetti.
  if (change && batchExit) return { next: NO_PENDING, decide: change };
  if (merged) {
    if (pending.batches > 0) {
      const batches = pending.batches - 1;
      return { next: batches === 0 ? NO_PENDING : { view: null, batches }, decide: merged };
    }
    return { next: { view: merged, batches: 0 }, decide: null };
  }
  if (batchExit) {
    if (pending.view) return { next: NO_PENDING, decide: pending.view };
    return { next: { view: null, batches: pending.batches + 1 }, decide: null };
  }
  return { next: pending, decide: null };
}
