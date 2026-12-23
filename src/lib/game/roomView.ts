/**
 * What a room's page shows one player: the game table (with its game-over screen once the
 * game is finished) or the room's lobby. Pure, so the decision is tested.
 *
 * `lobbyGameId` is the id of the game whose game-over screen this player closed with "Back to
 * lobby" (local state only; nothing is stored or broadcast). Keying it by game id is the reset:
 * a newly dealt game has another id, so it never opens in the lobby, and a game ending later
 * shows its own game-over screen again.
 */
export type RoomView = "lobby" | "game";

export function roomView({
  gameId,
  lobbyGameId,
}: {
  /** The game this client is on (null before any game). */
  gameId: string | null;
  /** The finished game this player went back to the lobby from, or null. */
  lobbyGameId: string | null;
}): RoomView {
  if (!gameId) return "lobby";
  return lobbyGameId === gameId ? "lobby" : "game";
}
