import { dayKey, dayNumber } from "./time";

export interface StreakGame {
  gameId: string;
  position: number;
  finishedAt: string;
}

export interface Streak {
  current: number;
  best: number;
}

/** Oldest first; the game id breaks a tie so the order is total. */
export function inPlayOrder<T extends StreakGame>(games: readonly T[]): T[] {
  return [...games].sort((a, b) => {
    const t = new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime();
    if (t !== 0) return t;
    return a.gameId < b.gameId ? -1 : a.gameId > b.gameId ? 1 : 0;
  });
}

/** Consecutive wins (position 1) in play order. `current` is the run that ends at the latest game. */
export function winStreak(games: readonly StreakGame[]): Streak {
  let current = 0;
  let best = 0;
  for (const g of inPlayOrder(games)) {
    current = g.position === 1 ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

/**
 * Consecutive Amsterdam calendar days with at least one game. `current` only counts while the
 * last day played is today or yesterday (a run is still alive until a full day is missed).
 */
export function dayStreak(games: readonly StreakGame[], now: Date): Streak {
  const days = [...new Set(games.map((g) => dayNumber(dayKey(g.finishedAt))))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of days) {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const today = dayNumber(dayKey(now));
  const alive = prev !== null && (prev === today || prev === today - 1);
  return { current: alive ? run : 0, best };
}

/** When a run of `n` consecutive wins was first reached (the finish time of the n-th win in the run), or null. */
export function winStreakReachedAt(games: readonly StreakGame[], n: number): string | null {
  let current = 0;
  for (const g of inPlayOrder(games)) {
    current = g.position === 1 ? current + 1 : 0;
    if (current >= n) return g.finishedAt;
  }
  return null;
}

/**
 * When `n` consecutive Amsterdam days with a game were first reached: the finish time of the first
 * game played on the n-th day of that run, or null.
 */
export function dayStreakReachedAt(games: readonly StreakGame[], n: number): string | null {
  let run = 0;
  let prev: number | null = null;
  for (const g of inPlayOrder(games)) {
    const d = dayNumber(dayKey(g.finishedAt));
    if (prev !== null && d === prev) continue;
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    prev = d;
    if (run >= n) return g.finishedAt;
  }
  return null;
}
