/**
 * The stupid-tax picks on the phone table: one card to take from the shithead and one card
 * of your own to give back. Pure, so the rules (tap again clears, another card replaces,
 * take and give are independent) are unit-tested. Indexes are the engine's: into the
 * shithead's `faceUp` or hole cards, and into your own `hand`, `faceUp` or hole cards.
 */
export type TaxTakeZone = "faceUp" | "hole";
export type TaxGiveZone = "hand" | "faceUp" | "hole";

export type TaxPick = {
  take: { zone: TaxTakeZone; index: number } | null;
  give: { zone: TaxGiveZone; index: number } | null;
};

export const NO_TAX_PICK: TaxPick = { take: null, give: null };

function toggle<Z extends string>(
  current: { zone: Z; index: number } | null,
  zone: Z,
  index: number,
): { zone: Z; index: number } | null {
  return current && current.zone === zone && current.index === index ? null : { zone, index };
}

/** Picks the card to take; the same card again clears it, another card replaces it. */
export function pickTake(p: TaxPick, zone: TaxTakeZone, index: number): TaxPick {
  return { ...p, take: toggle(p.take, zone, index) };
}

/** Picks the card to give; the same card again clears it, another card replaces it. */
export function pickGive(p: TaxPick, zone: TaxGiveZone, index: number): TaxPick {
  return { ...p, give: toggle(p.give, zone, index) };
}

/** The engine action for the picks, or null until both cards are picked. */
export function taxAction(
  p: TaxPick,
  seat: number,
): {
  type: "stupidTaxSwap";
  seat: number;
  takeZone: TaxTakeZone;
  takeIndex: number;
  giveZone: TaxGiveZone;
  giveIndex: number;
} | null {
  if (!p.take || !p.give) return null;
  return {
    type: "stupidTaxSwap",
    seat,
    takeZone: p.take.zone,
    takeIndex: p.take.index,
    giveZone: p.give.zone,
    giveIndex: p.give.index,
  };
}

/**
 * The engine addresses a card to give from the hand by its index in the engine's hand order,
 * while the hand row draws it sorted or grouped and reports a card id. These two convert
 * between them (-1 / null when the card is not in the hand).
 */
export function handIndexOf(hand: readonly { id: string }[], id: string): number {
  return hand.findIndex((c) => c.id === id);
}

/** The id of the hand card at an engine index, or null. */
export function handIdAt(hand: readonly { id: string }[], index: number): string | null {
  return hand[index]?.id ?? null;
}
