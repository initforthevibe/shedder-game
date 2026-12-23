import { playerAvatarOrDefault, playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { pointsFor } from "@/engine/scoring";

export interface StandingsPlayer {
  profile_id: string;
  display_name?: string | null;
  avatar?: string | null;
}

export interface Standing {
  playerId: string;
  name: string;
  avatar: string;
  /** 1-based finishing position. */
  position: number;
  /** League points (`pointsFor`: 4, 2, 1, last place 0). */
  points: number;
  isWinner: boolean;
  isShithead: boolean;
}

/**
 * The game-over rows, in finishing order. The winner is first; the shithead is last, but only
 * when at least two finished (a lone id is a winner, nobody lost). A missing player row (an
 * account that was deleted) shows "Removed player" and the default spade picture.
 */
export function standings(finishedOrder: readonly string[], players: readonly StandingsPlayer[]): Standing[] {
  const count = finishedOrder.length;
  return finishedOrder.map((playerId, i) => {
    const player = players.find((p) => p.profile_id === playerId);
    return {
      playerId,
      name: playerNameOrRemoved(player?.display_name),
      avatar: playerAvatarOrDefault(player?.avatar),
      position: i + 1,
      points: pointsFor(i + 1, count),
      isWinner: i === 0,
      isShithead: count > 1 && i === count - 1,
    };
  });
}
