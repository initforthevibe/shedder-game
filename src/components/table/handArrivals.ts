import type { Phase } from "@/engine/types";

/** Ids in `next` that were not in `prev`, in `next` order. */
export function arrivedIds(prev: string[], next: string[]): string[] {
  const had = new Set(prev);
  return next.filter((id) => !had.has(id));
}

/**
 * A pick-up: the pile had cards, it is empty now, and every card that was on it is in my hand now.
 * (The hand may gain more, e.g. the flipped card of a failed blind flip.) A burned pile whose
 * size the hand merely refills from the deck does not match, because the burned ids are gone.
 */
export function isPickUp(input: {
  prevPileIds: string[];
  nextPileIds: string[];
  prevHand: string[];
  nextHand: string[];
}): boolean {
  if (input.prevPileIds.length === 0 || input.nextPileIds.length !== 0) return false;
  const inHand = new Set(input.nextHand);
  return input.prevPileIds.every((id) => inHand.has(id));
}

/**
 * `isPickUp` for a change between two views. A new round (the previous view was "finished",
 * or the new one is the swap or stupid-tax phase) deals cards from a fresh deck, and card ids
 * repeat from game to game, so the change can look like a pick-up; it never is one.
 */
export function pickUpBetween(input: {
  prevPhase: Phase;
  nextPhase: Phase;
  prevPileIds: string[];
  nextPileIds: string[];
  prevHand: string[];
  nextHand: string[];
}): boolean {
  if (input.prevPhase === "finished" || input.nextPhase === "swap" || input.nextPhase === "stupidTax") return false;
  return isPickUp(input);
}
