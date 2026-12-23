import type { Card } from "@/engine/types";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { MASCOT_KEY } from "@/lib/avatars";
import { cardDisplay } from "./cardDisplay";

/*
 * Non-component helpers for the phone table (kept out of parts.tsx so that file exports
 * components only and Fast Refresh can keep state while editing it).
 */

export { ordinal } from "./statusLine";

/** The face string PlayingCard expects ("8♦", "JOKER"). */
export function faceString(card: Card): string {
  const d = cardDisplay(card);
  return d.joker ? "JOKER" : `${d.rank}${d.suit ?? ""}`;
}

export function playerFor(players: PlayerInfo[], playerId: string): PlayerInfo | undefined {
  return players.find((p) => p.profile_id === playerId);
}

export function nameFor(player: PlayerInfo | undefined): string {
  return playerNameOrRemoved(player?.display_name);
}

/** True when this player wears the mascot (last round's shithead). */
/** The winner (first out) wears the crown until the game ends. */
export function isWinner(finishedOrder: readonly string[], playerId: string): boolean {
  return finishedOrder.length > 0 && finishedOrder[0] === playerId;
}

export function isMascot(player: PlayerInfo | undefined): boolean {
  return player?.avatar === MASCOT_KEY;
}
