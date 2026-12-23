/**
 * The life of a flight ghost, as a pure reducer (DEV-557 step 5). A ghost is the card (or cards)
 * drawn flying from where they were played to the pile. It is visual only: the game state and the
 * view are never touched, so a ghost is removed when the real view shows the cards, and flies back
 * (or is dropped) when the move did not happen.
 *
 * - `start`: a ghost begins flying. `viewShown` is true for other players' plays (their batch comes
 *   with the view that already shows the cards) and false for your own press of Play.
 * - `arrived`: the flight reached the pile. With the view already showing the cards, the ghost is
 *   removed in this very step (no frame with two cards); otherwise it waits at the pile.
 * - `viewShowsCards`: the view now shows these card ids as played. A ghost whose cards are all in
 *   the set is `viewShown`; if it has also arrived, or is flying back, it is removed at once.
 * - `refused` / `timeout`: your move did not show up (the server said no, or the bounded wait ran
 *   out). Own ghosts still waiting fly back; ghosts the view already confirmed are left alone.
 * - `returned`: a ghost finished flying back: removed.
 * - `unmount`: everything is removed.
 */
export type GhostStatus = "flying" | "returning";

export type Ghost = {
  id: string;
  cardIds: string[];
  own: boolean;
  status: GhostStatus;
  arrived: boolean;
  viewShown: boolean;
};

export type GhostAction =
  | { type: "start"; id: string; cardIds: string[]; own: boolean; viewShown: boolean }
  | { type: "arrived"; id: string }
  | { type: "viewShowsCards"; shownIds: ReadonlySet<string> }
  | { type: "refused" }
  | { type: "timeout"; id: string }
  | { type: "returned"; id: string }
  | { type: "unmount" };

export const NO_GHOSTS: Ghost[] = [];

export function ghostsReducer(state: Ghost[], action: GhostAction): Ghost[] {
  switch (action.type) {
    case "start":
      if (state.some((g) => g.id === action.id) || action.cardIds.length === 0) return state;
      return [
        ...state,
        { id: action.id, cardIds: action.cardIds, own: action.own, status: "flying", arrived: false, viewShown: action.viewShown },
      ];
    case "arrived": {
      const g = state.find((x) => x.id === action.id);
      if (!g || g.arrived || g.status !== "flying") return state;
      if (g.viewShown) return state.filter((x) => x.id !== action.id);
      return state.map((x) => (x.id === action.id ? { ...x, arrived: true } : x));
    }
    case "viewShowsCards": {
      let changed = false;
      const next: Ghost[] = [];
      for (const g of state) {
        if (g.viewShown || !g.cardIds.every((id) => action.shownIds.has(id))) {
          next.push(g);
          continue;
        }
        changed = true;
        // Arrived (waiting at the pile) or already flying back: the move happened, so it is over.
        if (g.arrived || g.status === "returning") continue;
        next.push({ ...g, viewShown: true });
      }
      return changed ? next : state;
    }
    case "refused":
      return rollBack(state, () => true);
    case "timeout":
      return rollBack(state, (g) => g.id === action.id);
    case "returned":
      return state.some((g) => g.id === action.id && g.status === "returning")
        ? state.filter((g) => g.id !== action.id)
        : state;
    case "unmount":
      return state.length === 0 ? state : NO_GHOSTS;
  }
}

function rollBack(state: Ghost[], pick: (g: Ghost) => boolean): Ghost[] {
  let changed = false;
  const next = state.map((g) => {
    if (!g.own || g.viewShown || g.status === "returning" || !pick(g)) return g;
    changed = true;
    return { ...g, status: "returning" as const };
  });
  return changed ? next : state;
}

/** The card ids that are on the pile in the view while their ghost is still flying (drawn invisible there). */
export function landingIds(state: Ghost[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const g of state) if (g.viewShown && g.status === "flying") for (const id of g.cardIds) ids.add(id);
  return ids;
}

/** Ids of the cards of every ghost still waiting for the view (the ones `viewShowsCards` is about). */
export function waitingCardIds(state: Ghost[]): string[] {
  return state.filter((g) => !g.viewShown).flatMap((g) => g.cardIds);
}

/** The bounded wait for your own move to show up in the view. */
export const OWN_MOVE_TIMEOUT_MS = 2500;
