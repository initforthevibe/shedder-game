// Realtime topic names. Pure (no Supabase import), shared by the server that publishes and the
// browser that subscribes. The RLS policies in migrations 0005, 0017 and 0035 match these shapes
// exactly; change them together.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/**
 * The private topic one player receives their own redacted view on:
 * `room:<room uuid>:u:<profile uuid>`. Null unless both ids are canonical lower-case uuids, so a
 * malformed id can never produce a topic that is almost right.
 */
export function playerViewTopic(roomId: string, profileId: string): string | null {
  if (!isUuid(roomId) || !isUuid(profileId)) return null;
  return `room:${roomId}:u:${profileId}`;
}

/**
 * The private topic the league rail (spectators) receives the one shared spectator view on:
 * `room:<room uuid>:rail`. Authorised by migration 0035 (`can_rail_room`: a league member who is not
 * seated, in a room whose seated players are all league members). Null for a malformed id.
 */
export function railTopic(roomId: string): string | null {
  if (!isUuid(roomId)) return null;
  return `room:${roomId}:rail`;
}

/**
 * The private topic rail chat travels on: `room:<room uuid>:railchat`. Separate from the players'
 * `:chat` on purpose: spectators must never receive what players say about their hands.
 */
export function railChatTopic(roomId: string): string | null {
  if (!isUuid(roomId)) return null;
  return `room:${roomId}:railchat`;
}
