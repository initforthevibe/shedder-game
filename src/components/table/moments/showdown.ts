import { copyText } from "@/lib/copy/clean";
import type { GameEvent } from "@/engine/types";

/** What a flipped mystery card did: burned the pile, was played, or was eaten (picked up). */
export type MysteryOutcome = "burned" | "played" | "eaten";

/** Build-up before the last mystery card turns over, and how long the pay-off stays, in ms. */
export const SHOWDOWN_SUSPENSE_MS = 2500;
export const SHOWDOWN_PAYOFF_MS = 2200;

/**
 * When the table stops drawing the view from before the last flip (the live view already holds the
 * outcome, see `pickDisplayView`): when the pay-off starts, or "end" when it ends. One-line change.
 */
export const SHOWDOWN_RELEASE_AT: "payoff" | "end" = "payoff";

export type ShowdownResult = "out" | "eat";

/**
 * True only for a flip that decides the player's game: empty hand, no face-up cards and exactly
 * one face-down card, counted BEFORE the flip.
 */
export function isLastCardFlip(input: { handCount: number; faceUpCount: number; holeCount: number }): boolean {
  return input.handCount === 0 && input.faceUpCount === 0 && input.holeCount === 1;
}

/** A failed flip eats the pile; a played or burned one leaves the player out. */
export function showdownResult(outcome: MysteryOutcome): ShowdownResult {
  return outcome === "eaten" ? "eat" : "out";
}

/**
 * What a blind flip came to, from its event batch: a failed flip or a joker that the flipper
 * eats is "eaten" (the player takes the pile), else a burn is "burned", else "played".
 */
export function flipOutcome(events: readonly GameEvent[], flipSeat: number): MysteryOutcome {
  if (events.some((e) => e.type === "BLIND_FLIP_FAILED")) return "eaten";
  if (events.some((e) => e.type === "JOKER_EATEN" && e.victimSeat === flipSeat)) return "eaten";
  if (events.some((e) => e.type === "PILE_BURNED")) return "burned";
  return "played";
}

/**
 * Whether a blind flip seen in an event batch was a last-card flip. A flip is only legal with an
 * empty hand and no face-up cards, so what is left to tell is the face-down count:
 * - a played (or burned) flip is the last one exactly when that seat goes out in the same batch
 *   (also for your own flip, so a flip that did not take you out never counts);
 * - an eaten flip (failed, or a joker the flipper eats) is the last one when the seat shows 0
 *   face-down cards now (the view already moved on) or still shows 1 with nothing else (the view
 *   is still the one before the flip). A view after an eaten flip holds the pile, so "1
 *   face-down, empty hand" never means "after".
 * Accepted gap: with the Slap house rule PLAYER_OUT can be deferred, so others miss that showdown.
 */
export function flipWasLastCard(input: {
  outcome: MysteryOutcome;
  wentOut: boolean;
  seat: { handCount: number; faceUpCount: number; holeCount: number } | undefined;
}): boolean {
  const { outcome, wentOut, seat } = input;
  if (outcome !== "eaten") return wentOut;
  if (!seat) return false;
  return seat.holeCount === 0 || isLastCardFlip(seat);
}

/** Wording by who flipped ("you" or a name). */
export function showdownText(who: string, result: ShowdownResult | null, clean = false): string {
  const mine = who === "you";
  if (result === null) return mine ? "Your last card…" : `${who}'s last card…`;
  if (result === "out") return mine ? "You're out!" : `${who} is out!`;
  return mine ? copyText("showdown.mineEat", clean) : `${who} eats the pile`;
}
