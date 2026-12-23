/**
 * A best-of-3 journey series (DEV-714, spec section 2): the first player to win 2 games takes the
 * series. Losing one game is not losing the run. Pure state and a reducer; the journey game
 * container keeps it in memory (quitting the level drops it).
 */
export interface SeriesState {
  bestOf: 3;
  /** Every seat of the table, you first. */
  players: readonly string[];
  /** Games won so far, per player id (every player has an entry). */
  wins: Readonly<Record<string, number>>;
  /** Finishing orders of the games played, in order. */
  games: readonly (readonly string[])[];
  /** Who won the series, once someone reached `winsNeeded`; null while it runs. */
  winner: string | null;
}

export type SeriesAction = { type: "gameFinished"; finishedOrder: readonly string[] };

/** Wins needed to take a best-of-N series: 2 of 3. */
export function winsNeeded(bestOf: number): number {
  return Math.floor(bestOf / 2) + 1;
}

export function createSeries(players: readonly string[], bestOf: 3 = 3): SeriesState {
  return {
    bestOf,
    players: [...players],
    wins: Object.fromEntries(players.map((p) => [p, 0])),
    games: [],
    winner: null,
  };
}

/**
 * One finished game: its first finisher scores a win. A game after the series is decided, an empty
 * order, or a winner who is not at the table changes nothing (the same state is returned).
 */
export function seriesReducer(state: SeriesState, action: SeriesAction): SeriesState {
  if (action.type !== "gameFinished") return state;
  if (state.winner !== null) return state;
  const first = action.finishedOrder[0];
  if (first === undefined || !(first in state.wins)) return state;
  const wins = { ...state.wins, [first]: state.wins[first] + 1 };
  const winner = wins[first] >= winsNeeded(state.bestOf) ? first : null;
  return { ...state, wins, games: [...state.games, [...action.finishedOrder]], winner };
}

export function seriesDone(state: SeriesState): boolean {
  return state.winner !== null;
}

/** The player with the most wins, or null when the top is shared (0-0, 1-1). */
export function seriesLeader(state: SeriesState): string | null {
  let best: string | null = null;
  let tie = false;
  for (const p of state.players) {
    const w = state.wins[p];
    if (best === null || w > state.wins[best]) {
      best = p;
      tie = false;
    } else if (w === state.wins[best]) tie = true;
  }
  return tie ? null : best;
}

/** The game being played now (1-based) while the series runs; the last game played once it is over. */
export function seriesGameNumber(state: SeriesState): number {
  return seriesDone(state) ? state.games.length : state.games.length + 1;
}

/**
 * The finishing order the level result is computed from once the series is over: the series winner
 * first, then everyone else as they finished the deciding game. When you lost the series you go
 * last, so a series is passed only by winning it (never a soft pass on a lost series). Null while
 * the series runs.
 */
export function seriesFinishOrder(state: SeriesState, youId: string): string[] | null {
  if (state.winner === null) return null;
  const deciding = state.games[state.games.length - 1] ?? [];
  const rest = [...deciding, ...state.players.filter((p) => !deciding.includes(p))].filter((p) => p !== state.winner);
  if (state.winner === youId) return [youId, ...rest];
  return [state.winner, ...rest.filter((p) => p !== youId), youId];
}

export interface SeriesScoreRow {
  id: string;
  name: string;
  wins: number;
}

/** The score, one row per seat in seat order (you first), with the names shown at the table. */
export function seriesScore(state: SeriesState, names: Readonly<Record<string, string>>): SeriesScoreRow[] {
  return state.players.map((id) => ({ id, name: names[id] ?? id, wins: state.wins[id] ?? 0 }));
}

/** "You 1 - 0 Harambe" for two seats, "You 1, Glitter 0, Punk 1" for more. */
export function seriesScoreText(state: SeriesState, names: Readonly<Record<string, string>>): string {
  const rows = seriesScore(state, names);
  if (rows.length === 2) return `${rows[0].name} ${rows[0].wins} - ${rows[1].wins} ${rows[1].name}`;
  return rows.map((r) => `${r.name} ${r.wins}`).join(", ");
}

/** A short headline: who won the series, or who leads it now. */
export function seriesHeadline(state: SeriesState, youId: string, names: Readonly<Record<string, string>>): string {
  if (state.winner !== null) return state.winner === youId ? "Series won!" : `${names[state.winner] ?? state.winner} takes the series`;
  const lead = seriesLeader(state);
  if (lead === null) return state.games.length === 0 ? "Best of 3" : "All square";
  return lead === youId ? "You lead the series" : `${names[lead] ?? lead} leads the series`;
}
