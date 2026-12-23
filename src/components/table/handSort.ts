import type { Card, Rank } from "@/engine/types";

// Low→high display order: the normal rank order, 2 up to A (owner's choice, 2026-11-15; it used
// to put the power cards 10 and 2 at the high end), with jokers after the Ace.
export const HAND_ORDER: Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "JOKER"];
const rankPos = (r: Rank) => HAND_ORDER.indexOf(r);

export type SortMode = "deal" | "asc" | "desc";
/** The Order choices in the Hand panel, left to right. */
export const SORT_OPTIONS: readonly { mode: SortMode; label: string }[] = [
  { mode: "deal", label: "As dealt" },
  { mode: "asc", label: "Low → high" },
  { mode: "desc", label: "High → low" },
];

/** The Hand key's spoken name, with what is on (the visible key only shows a dot). */
export function handToolsLabel(mode: SortMode, grouped: boolean): string {
  const parts = [mode === "asc" ? "sorted low to high" : mode === "desc" ? "sorted high to low" : null, grouped ? "grouped by rank" : null];
  const on = parts.filter(Boolean).join(", ");
  return on ? `Hand: ${on}` : "Hand: sort and group";
}

/** The Hand key shows a dot while the hand is sorted or grouped. */
export function handToolsActive(mode: SortMode, grouped: boolean): boolean {
  return mode !== "deal" || grouped;
}

/** Display-only sort (selection/play are by card id, so reordering is safe). Never mutates. */
export function sortHand(cards: Card[], mode: SortMode): Card[] {
  return mode === "deal"
    ? cards
    : [...cards].sort((a, b) => (mode === "asc" ? rankPos(a.rank) - rankPos(b.rank) : rankPos(b.rank) - rankPos(a.rank)));
}
