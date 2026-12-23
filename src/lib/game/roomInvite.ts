// What a visitor sees on /room/<id>, and the fixed messages for a failed join.
// Pure: no Next, React or Supabase imports.

// Only for a signed-in viewer who is NOT seated: the room page redirects signed-out
// visitors to sign-up and renders the lobby for seated players before it asks this.
export type RoomInviteState =
  /** No such room: the existing not-found screen. */
  | "not_found"
  /** Lobby with a free seat: invite screen with the "Join table" button. */
  | "joinable"
  /** Lobby with every seat taken: invite screen, no button. */
  | "full"
  /** A game is running (or the room is otherwise closed): "already started". */
  | "started";

export interface RoomInviteInput {
  /** Null when the room does not exist. `status` is the raw rooms.status value. */
  room: { status: string; seatCount: number } | null;
  /** Pass MAX_PLAYERS: the same cap seatPlayer enforces. */
  maxPlayers: number;
}

export function roomInviteState({ room, maxPlayers }: RoomInviteInput): RoomInviteState {
  if (!room) return "not_found";
  if (room.status !== "lobby") return "started";
  if (room.seatCount >= maxPlayers) return "full";
  return "joinable";
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Room ids are UUIDs; anything else cannot be a room, so it never reaches the database. */
export function isRoomId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

// Error codes returned by POST /api/rooms/[id]/join, and the only text the invite screen
// shows for them. Raw server text never reaches the page.
export const ROOM_JOIN_ERRORS = {
  unauthorized: "Your session ended. Sign in again to take a seat.",
  room_not_found: "This table no longer exists.",
  not_in_lobby: "This game has already started.",
  room_full: "This table is full.",
  join_failed: "Could not take a seat. Try again in a moment.",
} as const;

export type RoomJoinErrorCode = keyof typeof ROOM_JOIN_ERRORS;

/** The message for a known code; the generic failure message for anything else. */
export function roomJoinErrorMessage(code: unknown): string {
  if (typeof code === "string" && Object.prototype.hasOwnProperty.call(ROOM_JOIN_ERRORS, code)) {
    return ROOM_JOIN_ERRORS[code as RoomJoinErrorCode];
  }
  return ROOM_JOIN_ERRORS.join_failed;
}
