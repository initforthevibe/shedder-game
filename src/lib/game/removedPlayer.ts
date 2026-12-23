// A player who deleted their account (DEV-560) leaves no profile behind: the game results and
// finished games other players share keep a NULL player (results) or an id that matches no
// profile (game state). Everything that shows a player by profile id falls back to this one
// name and picture, so no screen crashes or invents its own label. Pure: no React, no Supabase.

export const REMOVED_PLAYER_NAME = "Removed player";
/** The default avatar (a legacy symbol, drawn as text by `Avatar` / `PlayerAvatar`). */
export const REMOVED_PLAYER_AVATAR = "♠";

/** The name to show: the trimmed name, or "Removed player" when there is none (no profile). */
export function playerNameOrRemoved(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : REMOVED_PLAYER_NAME;
}

/** The picture to show: the stored one, or the default avatar when there is none. */
export function playerAvatarOrDefault(avatar: string | null | undefined): string {
  return avatar ? avatar : REMOVED_PLAYER_AVATAR;
}

/** True when a player row has no usable name: its profile is gone. */
export function isRemovedPlayer(player: { display_name?: string | null } | null | undefined): boolean {
  return !player || !player.display_name?.trim();
}
