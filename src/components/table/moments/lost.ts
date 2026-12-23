/**
 * True only on the render where the game became finished and YOU are the last in the finishing
 * order (the shithead): the previous finished list was not yet complete, the current one holds
 * every seat and ends with you. A reload of a finished game (no change), a round change (full
 * list to empty), going out first or in the middle, and spectators all give false. The engine
 * appends the loser when the second-to-last player goes out, so the list is complete exactly
 * when the game is finished (`lastShithead` in src/lib/avatars.ts reads the same last entry).
 */
export function lostNow(input: {
  prevFinished: readonly string[];
  finished: readonly string[];
  myId: string | null;
  playerCount: number;
}): boolean {
  const { prevFinished, finished, myId, playerCount } = input;
  return (
    myId !== null &&
    playerCount >= 2 &&
    prevFinished.length < playerCount &&
    finished.length === playerCount &&
    finished[finished.length - 1] === myId
  );
}

/**
 * True while you are one of the last two players still in (not in the finished list yet), so the
 * shithead reveal file can be fetched before it may be needed. A two-player game is down to two
 * from the start.
 */
export function shouldWarmReveal(input: {
  finished: readonly string[];
  myId: string | null;
  playerCount: number;
}): boolean {
  const { finished, myId, playerCount } = input;
  if (myId === null || playerCount < 2) return false;
  if (finished.includes(myId)) return false;
  return playerCount - finished.length <= 2;
}
