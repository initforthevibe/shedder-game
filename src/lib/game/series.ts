/**
 * SHIT series (DEV-541). Pure helpers; no stored letters. A player's letters are the number of
 * games of the room's current series in which they finished last, capped at the length of the
 * word. The room stores only when the series started (`rooms.series_started_at`).
 */

export const SERIES_WORD = "SHIT";
export const SERIES_LENGTH = SERIES_WORD.length;

/** The part of a `game_results` row the series reads. `profile_id` is null for a removed account. */
export interface SeriesResultRow {
  profile_id: string | null;
  was_shithead: boolean;
}

export interface SeriesSnapshot {
  /** Letters earned per player (1..4); players with none are absent. */
  letters: Record<string, number>;
  /** Somebody has spelled the whole word. */
  over: boolean;
  /** The player who spelled it (the official shithead), or null while the series runs. */
  officialShitheadId: string | null;
}

/** Letters per player from the series' finished-game results. */
export function lettersFromResults(rows: readonly SeriesResultRow[]): Record<string, number> {
  const letters: Record<string, number> = {};
  for (const r of rows) {
    if (!r.was_shithead || !r.profile_id) continue;
    letters[r.profile_id] = Math.min(SERIES_LENGTH, (letters[r.profile_id] ?? 0) + 1);
  }
  return letters;
}

export function seriesSnapshot(rows: readonly SeriesResultRow[]): SeriesSnapshot {
  const letters = lettersFromResults(rows);
  const official = Object.entries(letters).find(([, n]) => n >= SERIES_LENGTH)?.[0] ?? null;
  return { letters, over: official !== null, officialShitheadId: official };
}

export const EMPTY_SERIES: SeriesSnapshot = { letters: {}, over: false, officialShitheadId: null };

export function lettersOf(snapshot: SeriesSnapshot | null | undefined, playerId: string): number {
  return snapshot?.letters[playerId] ?? 0;
}

/** The four letter slots for a player with `count` letters: the earned ones lit. */
export function letterSlots(count: number, word: string = SERIES_WORD): { letter: string; lit: boolean }[] {
  const n = Math.max(0, Math.min(SERIES_LENGTH, Math.floor(count)));
  return word.split("").map((letter, i) => ({ letter, lit: i < n }));
}

/** What a player has spelled so far: "", "S", "SH", "SHI", "SHIT". */
export function spelled(count: number, word: string = SERIES_WORD): string {
  return word.slice(0, Math.max(0, Math.min(SERIES_LENGTH, Math.floor(count))));
}

/** Screen-reader text for a player's letters. */
export function lettersLabel(count: number, word: string = SERIES_WORD): string {
  const s = spelled(count, word);
  return s ? `Spelled ${s.split("").join(" ")} so far` : "No letters yet";
}

/**
 * The `series` field of a create or lobby-edit request: true turns the series on, false off,
 * absent leaves it. Anything else is a bad request.
 */
export function parseSeriesField(value: unknown): { ok: true; series: boolean | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, series: undefined };
  if (typeof value === "boolean") return { ok: true, series: value };
  return { ok: false };
}

/**
 * The new `rooms.series_started_at` after a create or edit, or undefined when it must not change.
 * Switching on while a series already runs keeps its start (so letters survive a rules edit).
 */
export function seriesStartedAfterEdit(
  series: boolean | undefined,
  current: string | null,
  now: Date,
): string | null | undefined {
  if (series === undefined) return undefined;
  if (!series) return null;
  return current ?? now.toISOString();
}

/**
 * What a deal does to the series: the room's `series_started_at` for the next game. A finished
 * series starts again from now (letters back to zero); a running one keeps its start; no series stays null.
 */
export function seriesStartForDeal(current: string | null, over: boolean, now: Date): string | null {
  if (!current) return null;
  return over ? now.toISOString() : current;
}

/** The label of the lobby's deal key. */
export function dealLabel(over: boolean): string {
  return over ? "Start a new series" : "Deal";
}
