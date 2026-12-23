/**
 * Whether a fetched view may be shown. A response is ignored when its game is no longer the
 * current one (a fetch for the old game resolving after RUN IT BACK) or when its version is lower
 * than the one already shown for this game (a slower, older fetch that lost the race). The shown
 * version is reset to null when the game id changes, because a new game starts its versions over.
 */
export function acceptView(input: {
  currentGameId: string;
  responseGameId: string;
  shownVersion: number | null;
  incomingVersion: number;
}): boolean {
  if (input.responseGameId !== input.currentGameId) return false;
  return input.shownVersion === null || input.incomingVersion >= input.shownVersion;
}

/**
 * Whether the game a request was made for is still the current one. An action response or a failed
 * fetch of an old game (RUN IT BACK changed the game id meanwhile) must not touch the new game's
 * held events or state: the caller captures its game id when it starts and compares here before
 * applying anything.
 */
export function isCurrentGame(currentGameId: string, requestGameId: string): boolean {
  return currentGameId === requestGameId;
}
