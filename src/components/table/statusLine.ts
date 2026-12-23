import { effectiveTop } from "@/engine/cards";
import { jokerCount, powerOf, rankOf } from "@/engine/powers";
import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { ordinal as ordinalOf } from "@/lib/ordinal";
import { cardText } from "./cardDisplay";

/** "1st", "2nd"… for a zero-based finishing index. */
export function ordinal(index: number): string {
  return ordinalOf(index + 1);
}

/** What the viewer must beat, in plain words, read through the engine's effectiveTop. */
function requirement(view: GameView): string {
  const top = effectiveTop(view.pile, view.config);
  const power = top === null ? null : powerOf(top, view.config);
  if (top === null || top === "JOKER" || power === "reset" || power === "burn") return "Play anything";
  if (power === "under") return `Play a ${top} or lower`;
  const card = [...view.pile].reverse().find((c) => c.rank === top);
  return card ? `Beat the ${cardText(card)}` : "Play anything";
}

/**
 * Cards that answer a nomination under this room's config, in the old text's order: the reset,
 * mirror and nominate cards wherever they sit (engine `answersNomination`), then the joker when the
 * table has jokers.
 */
function answerRanks(view: GameView): string {
  const ranks: string[] = [];
  for (const p of ["reset", "mirror", "nominate"] as const) {
    const r = rankOf(p, view.config);
    if (r) ranks.push(r);
  }
  if (jokerCount(view.config) > 0) ranks.push("Joker");
  return ranks.length === 1 ? ranks[0] : `${ranks.slice(0, -1).join(", ")} or ${ranks[ranks.length - 1]}`;
}

/**
 * One plain sentence for the status strip. `swapPending` holds display names of the
 * players who have not finished swapping.
 */
export function statusLine(input: {
  view: GameView;
  mySeat: number | null;
  nameOf: (seat: number) => string;
  legal: LegalActions | null;
  swapPending: string[];
}): string {
  const { view, mySeat, nameOf, legal, swapPending } = input;
  const me = mySeat !== null ? view.seats[mySeat] : undefined;

  switch (view.phase) {
    case "finished":
      return "Game over";
    case "swap":
      if (me && !me.lockedSwap) return "Swap cards, then press Done";
      return swapPending.length > 0 ? `Waiting for ${swapPending.join(", ")}` : "Waiting for the others";
    case "slapWindow":
      return legal?.canSlap ? "Slap the pile!" : "Slap window";
    case "jokerStandoff":
      return legal && legal.counterJokerCardIds.length > 0 ? "Joker stand-off: play a Joker to counter" : "Joker stand-off";
    case "aceNomination": {
      const nominator = view.interrupt?.kind === "nomination" ? view.interrupt.nominator : view.activeSeat;
      return nominator === mySeat ? "Choose who answers the ace" : `${nameOf(nominator)} is choosing who answers the ace`;
    }
    case "stupidTax": {
      const tax = view.stupidTax;
      if (!tax) return "Stupid tax";
      if (tax.winnerSeat === mySeat) return `Take one of ${nameOf(tax.shitheadSeat)}'s cards, give one of yours`;
      if (tax.shitheadSeat === mySeat) return `${nameOf(tax.winnerSeat)} is taking one of your cards`;
      return `${nameOf(tax.winnerSeat)} is collecting the stupid tax`;
    }
    case "turn":
      break;
  }

  if (me?.out) {
    const place = view.finishedOrder.indexOf(me.playerId);
    const ord = place >= 0 ? ordinal(place) : null;
    return ord ? `You're out · ${ord}. Watching the rest.` : "You're out. Watching the rest.";
  }
  if (view.activeSeat !== mySeat) return `${nameOf(view.activeSeat)} is playing…`;

  if (legal?.canBlindFlip) return "Your turn. Flip a face-down card";
  if (view.mustAnswerNomination) {
    return legal?.allowAnyCard ? "Answer the ace, or pick up" : `Answer the ace: ${answerRanks(view)}, or pick up`;
  }
  if (legal?.allowAnyCard) return "Your turn.";
  if (legal && legal.playableCardIds.length === 0 && legal.canPickUp) return "Nothing to play. Pick up the pile";
  return `Your turn. ${requirement(view)}`;
}
