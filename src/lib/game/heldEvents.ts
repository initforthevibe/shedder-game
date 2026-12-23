/**
 * Pairs the event batch of a live-game broadcast with the view it belongs to, so the table sees
 * both in the same render (stickers, sounds and the finishing list then describe the same move).
 *
 * A batch is held until a view with `version >= batch.version` has been set. It is delivered at
 * once when the view is already that new (the dedupe path), when it has no version, and - by the
 * caller - when the refetch fails or `HELD_EVENTS_TIMEOUT_MS` passes, so events are never lost
 * or stalled. Batches come out in version order, a version is delivered at most once, and an
 * empty batch is never held. The queue is pure; the timers and the fetch live in `useGame`.
 */
export const HELD_EVENTS_TIMEOUT_MS = 2000;

export type HeldBatch<E> = { version: number; events: E[] };

const SEEN_MAX = 200;

export function createHeldEvents<E>() {
  let held: HeldBatch<E>[] = [];
  const seen = new Set<number>(); // versions held or delivered (duplicates are dropped)

  const remember = (version: number) => {
    seen.add(version);
    if (seen.size > SEEN_MAX) seen.delete(seen.values().next().value as number);
  };
  const byVersion = (a: HeldBatch<E>, b: HeldBatch<E>) => a.version - b.version;
  const take = (pred: (b: HeldBatch<E>) => boolean): HeldBatch<E>[] => {
    const out = held.filter(pred).sort(byVersion);
    held = held.filter((b) => !pred(b));
    return out;
  };

  return {
    /**
     * A broadcast arrived. `viewVersion` is the version of the view held right now (null when
     * there is none yet). Returns the batches to deliver now, in order.
     */
    push(version: number | undefined, events: E[], viewVersion: number | null): HeldBatch<E>[] {
      if (events.length === 0) return [];
      if (version === undefined) return [{ version: -1, events }];
      if (seen.has(version)) return [];
      remember(version);
      const batch = { version, events };
      if (viewVersion !== null && version <= viewVersion) {
        return [...take((b) => b.version <= viewVersion), batch].sort(byVersion);
      }
      held.push(batch);
      return [];
    },
    /** A view with this version was set: release every batch it covers. */
    releaseThrough(viewVersion: number): HeldBatch<E>[] {
      return take((b) => b.version <= viewVersion);
    },
    /** The wait for one batch ran out: release it and every earlier one. */
    releaseUpTo(version: number): HeldBatch<E>[] {
      return take((b) => b.version <= version);
    },
    /** The refetch failed: release everything, in order. */
    releaseAll(): HeldBatch<E>[] {
      return take(() => true);
    },
    pending(): number {
      return held.length;
    },
    clear(): void {
      held = [];
      seen.clear();
    },
  };
}
