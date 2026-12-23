import type { GameView, LegalActions } from "@/engine";

/**
 * DEV-1172. A drawn-card quick-play window closes silently: no event, no phase change, so the
 * live server never saves its expiry (`isNoOpRequest`) and it stays in the stored state until the
 * next move clears it (saving it would bump every player's version and hint at the drawn card).
 * The engine refuses a late quick play, and the live client hides the window from the moment its
 * deadline passes: `closedDeadline` is the deadline of the window the client timer closed.
 */
export function closeDrawnWindow(
  view: GameView | null, legal: LegalActions | null, closedDeadline: number | null,
): { view: GameView | null; legal: LegalActions | null } {
  const steal = view?.steal;
  if (!view || steal?.kind !== "drawn" || closedDeadline === null || steal.deadline !== closedDeadline) {
    return { view, legal };
  }
  return { view: { ...view, steal: null }, legal: legal ? { ...legal, stealCardIds: [] } : legal };
}

/** The deadline the live client should wake up for, or 0: never a drawn window (see above). */
export function resolvableStealDeadline(view: GameView): number {
  return view.steal && view.steal.kind !== "drawn" ? view.steal.deadline : 0;
}
