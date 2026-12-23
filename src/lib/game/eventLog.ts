import type { GameEvent } from "@/engine";
import { SPECIAL_ACCENT } from "./cardAccents";

/** A game event rendered as one short, accent-coloured log line. null = not shown. */
export function eventLineFor(
  event: GameEvent,
  nameOf: (seat: number) => string,
): { text: string; accent?: string } | null {
  switch (event.type) {
    case "PLAYED": {
      const r = event.cards[0]?.rank;
      const n = event.cards.length;
      return { text: `${nameOf(event.seat)} played ${r}${n > 1 ? ` ×${n}` : ""}`, accent: r ? SPECIAL_ACCENT[r] : undefined };
    }
    case "PICKED_UP": return { text: `${nameOf(event.seat)} ate the pile (${event.count}) 💩`, accent: "#e8372a" };
    case "MISPLAY_EATEN": return { text: `${nameOf(event.seat)} misplayed ${event.rank} — ate the pile (${event.count}) 💩`, accent: "#e8372a" };
    case "JOKER_EATEN": return { text: `${nameOf(event.victimSeat)} ate a joker (${event.count}) 🃏`, accent: "#e8372a" };
    case "EXTRA_DRAWN": return { text: `${nameOf(event.seat)} drew a free card 🎴` };
    case "JOKER_BLOCKED": return { text: `${nameOf(event.seat)} blocked the joker 🛡️` };
    case "PILE_BURNED": return { text: `🔥 ${nameOf(event.bySeat)} burned the pile`, accent: "#f9c22e" };
    case "PLAYERS_SKIPPED": return { text: `Skipped ${event.count}`, accent: "#34d399" };
    case "DIRECTION_REVERSED": return { text: "Direction reversed ⟲", accent: "#8b5cf6" };
    case "NOMINATED": return { text: `${nameOf(event.bySeat)} nominated ${nameOf(event.targetSeat)}`, accent: "#f9c22e" };
    case "JOKER_THROWN": return { text: `${nameOf(event.bySeat)} threw a joker at ${nameOf(event.targetSeat)} 🃏` };
    case "JOKER_COUNTERED": return { text: `${nameOf(event.bySeat)} countered the joker 🃏` };
    case "QUICK_PLAYED": return { text: `${nameOf(event.seat)} quick-played the ${event.rank} they drew`, accent: "#e8372a" };
    case "TURN_STOLEN": return { text: `${nameOf(event.seat)} STOLE the turn (four ${event.rank}s)`, accent: "#e8372a" };
    case "COUNTER_EIGHT": return { text: `${nameOf(event.seat)} countered with ${event.count} eight${event.count > 1 ? "s" : ""}`, accent: "#34d399" };
    case "PLAYER_OUT": return { text: `${nameOf(event.seat)} is OUT (#${event.position})`, accent: "#34d399" };
    case "TURN_TIMED_OUT": return { text: `${nameOf(event.seat)} timed out` };
    case "SLAP_PENALTY": return { text: `${nameOf(event.seat)} was slow to slap` };
    case "GAME_STARTED": return { text: "Game on ♠", accent: "#f9c22e" };
    case "TAX_APPLIED": return { text: "Stupid tax — a card was confiscated", accent: "#f9c22e" };
    case "TAX_FORFEITED": return { text: "Stupid tax forfeited — winner ran out of time ⏱", accent: "#e8372a" };
    default: return null; // SWAP_LOCKED, *_WINDOW_*, SLAP_TAPPED, GAME_FINISHED, BLIND_FLIP_FAILED, etc.
  }
}
