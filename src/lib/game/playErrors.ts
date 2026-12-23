import { TOO_MANY_PLAYERS_MESSAGE } from "./config";

// What /play shows when creating or joining a table fails. The message depends on the HTTP status;
// the server's text is only ever used to tell "room is full" from "room is not in lobby" on a 409
// join, and is never shown, so server text never reaches the page.

/** Shown only when the request itself could not be made. */
export const NETWORK_ERROR_MESSAGE = "Network error. Check your connection and try again.";
/** Shown for a failed response we have no specific copy for (including a non-JSON error page). */
export const SERVER_ERROR_MESSAGE = "Something went wrong on our side. Try again in a moment.";

export function createRoomErrorMessage(status: number | undefined): string {
  if (status === 401) return "Your session ended. Sign in again to start a table.";
  if (status === 429) return "You started a lot of tables just now. Slow down and try again in a minute.";
  return SERVER_ERROR_MESSAGE;
}

export function joinByCodeErrorMessage(status: number | undefined, serverError?: unknown): string {
  if (status === 401) return "Your session ended. Sign in again to take a seat.";
  if (status === 403) return "That request came from another site. Open shithead.eu and try again.";
  if (status === 404) return "No table has that code. Check it and try again.";
  if (status === 429) return "Too many tries. Slow down and try again in a minute.";
  if (status === 409) {
    if (serverError === "room is full") return "That table is full.";
    if (serverError === "room is not in lobby") return "That game has already started.";
    return "That table can't be joined right now.";
  }
  return SERVER_ERROR_MESSAGE;
}

/** What the lobby shows when the host's table change fails (`PATCH /api/rooms/[id]`). */
export function changeTableErrorMessage(status: number | undefined): string {
  if (status === 401) return "Your session ended. Sign in again to change the table.";
  if (status === 403) return "Only the host can change the table.";
  if (status === 409) return "The game has already started, so the table can't change.";
  if (status === 422) return "Those rules don't work together. Check the custom cards and try again.";
  if (status === 429) return "You changed the table a lot just now. Try again in a minute.";
  return SERVER_ERROR_MESSAGE;
}

/**
 * What the lobby shows when the host's Start fails (`POST /api/rooms/[id]/start`). Fixed copy per
 * status; the server's text only tells the 409 cases apart (too few players, too many, already
 * started) and is never shown, so an internal engine message (`createGame` can throw on a 409)
 * can't reach the page.
 */
export function startRoomErrorMessage(status: number | undefined, serverError?: unknown): string {
  if (status === 401) return "Your session ended. Sign in again to start the game.";
  if (status === 403) return "Only the host can start the game.";
  if (status === 404) return "This room no longer exists. Go back and start a new table.";
  if (status === 409) {
    if (serverError === "need at least 2 players to start") return "You need at least 2 players to start.";
    if (serverError === TOO_MANY_PLAYERS_MESSAGE) return TOO_MANY_PLAYERS_MESSAGE;
    if (serverError === "room is not in lobby") return "The game has already started.";
    return "The game can't start right now. Check the table and try again.";
  }
  return SERVER_ERROR_MESSAGE;
}
