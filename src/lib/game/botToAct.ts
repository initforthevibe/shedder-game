import { legalActions } from "@/engine";
import type { GameState } from "@/engine";
import { botMove, type BotOptions } from "./botMove";

/**
 * Which bot (if any) the practice scheduler should run now. Seat 0 is the human; seats 1-3 are
 * bots. Pure, so the practice driver (`usePracticeGame`) stays a thin timer loop.
 *
 * A bot that is out normally never acts, with one exception: the Ace nomination. A player who
 * goes out on their last Aces still picks who answers (owner's rule 2026-11-15, engine
 * `doNominate`), so the nominating bot acts even when it is out. Without that the table sat
 * through the whole nomination timer waiting for a bot that was never asked.
 */
export function botToAct(s: GameState, options: BotOptions = {}): number | null {
  const isBot = (i: number) => i !== 0 && i < s.seats.length;
  const isPlayingBot = (i: number) => isBot(i) && !s.seats[i].out;
  if (s.steal) {
    for (let i = 1; i < s.seats.length; i++) {
      if (s.seats[i].out || i === s.activeSeat) continue;
      const la = legalActions(s, s.seats[i].playerId);
      if (la.stealCardIds.length > 0 || la.counterEightCardIds.length > 0) return i;
    }
  }
  if (s.phase === "stupidTax" && s.stupidTax)
    return isPlayingBot(s.stupidTax.winnerSeat) ? s.stupidTax.winnerSeat : null;
  if (s.phase === "turn") return isPlayingBot(s.activeSeat) ? s.activeSeat : null;
  if (s.phase === "aceNomination" && s.interrupt?.kind === "nomination")
    return isBot(s.interrupt.nominator) ? s.interrupt.nominator : null;
  if (s.phase === "jokerStandoff" && s.interrupt?.kind === "joker") {
    if (options.difficulty) {
      // With dials a bot may answer the human's joker: the first bot whose decision is to counter.
      for (let i = 1; i < s.seats.length; i++) if (isPlayingBot(i) && botMove(s, i, options)) return i;
      return null;
    }
    const end = s.interrupt.chain[s.interrupt.chain.length - 1];
    // only act if a counter exists; otherwise let the deadline force the eat
    if (isPlayingBot(end) && botMove(s, end)) return end;
  }
  return null; // slapWindow + human turns: wait
}
