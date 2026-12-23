import { rankOf } from "@/engine/powers";
import type { GameView } from "@/engine/view";

/** What `nominatedSeat` reads: the three fields it needs, plus the seats and the rules when the caller has them. */
export type NominationView = Pick<GameView, "mustAnswerNomination" | "activeSeat" | "phase"> &
  Partial<Pick<GameView, "seats" | "config">>;

/**
 * The seat that was nominated with an Ace and still has to answer, or null. It is set from the
 * NOMINATED event (the engine sets `mustAnswerNomination` and hands the turn to the target in the
 * same step) until that player answers with a 2, 5, Ace or Joker, picks up the pile, eats a wrong
 * card or times out, which clears the flag. While the Ace player is still choosing (the
 * `aceNomination` phase) nobody is nominated yet; there is nobody in the swap phase or a finished
 * game. An interrupt window that opens during the obligation (a steal or slap window) keeps the
 * seat. With the seats and rules in hand it also says null for a seat that is out, a seat number
 * outside the table, or a room without the Ace rule.
 *
 * Used by the nominate sound's cut-off and by the seat marker (the pointing hand and the tag). The
 * view does not record who nominated (only the NOMINATED event does), so there is no `nominatedBy`.
 */
export function nominatedSeat(view: NominationView): number | null {
  if (!view.mustAnswerNomination) return null;
  if (view.phase === "swap" || view.phase === "finished" || view.phase === "aceNomination") return null;
  if (view.config && !rankOf("nominate", view.config)) return null;
  const seat = view.activeSeat;
  if (!Number.isInteger(seat) || seat < 0) return null;
  if (view.seats) {
    if (seat >= view.seats.length) return null;
    if (view.seats[seat].out) return null;
  }
  return seat;
}
