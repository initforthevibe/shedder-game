/**
 * The `railEnabled` field of a lobby edit (`PATCH /api/rooms/[id]`): true or false sets
 * `rooms.rail_enabled`, absent leaves it as it is, anything else is a bad request. Only the host can
 * send it and only while the room is in the lobby (the route's own rules), so the rail can never be
 * switched mid-game.
 */
export function parseRailEnabledField(value: unknown): { ok: true; railEnabled: boolean | undefined } | { ok: false } {
  if (value === undefined) return { ok: true, railEnabled: undefined };
  if (typeof value === "boolean") return { ok: true, railEnabled: value };
  return { ok: false };
}
