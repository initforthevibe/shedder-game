import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_PLAYERS } from "@/lib/game/config";
import { broadcast } from "@/lib/game/api";
import { recordInviter } from "@/lib/invites/recordInviter";

export type SeatFailure = "room_not_found" | "not_in_lobby" | "room_full" | "players_failed" | "join_failed";

export type SeatResult = { ok: true; roomId: string } | { ok: false; reason: SeatFailure };

/** Postgres unique_violation: another insert took the same seat (or this player is already in). */
const UNIQUE_VIOLATION = "23505";

/** The message the room_players_lobby_only trigger raises when the room has left the lobby. */
export function isNotInLobbyError(err: { message?: string } | null | undefined): boolean {
  return typeof err?.message === "string" && err.message.includes("room_not_in_lobby");
}

/** Lost seat races are retried this many times before giving up. */
const MAX_ATTEMPTS = 3;

/**
 * Seats `profileId` in a room found by join code or by id. The single place that seats a
 * joining player, shared by POST /api/rooms/join (code) and POST /api/rooms/[id]/join (link).
 * `db` must be the service client: the caller has already checked the user is signed in.
 *
 * Rules: the room must exist and be in the lobby; an already-seated player succeeds without
 * a second row; at most MAX_PLAYERS seats (the same constant the invite screen uses for
 * "full"); the new seat is max(seat) + 1; on success the lobby is told over `room:<id>` so the other players' lists update live.
 *
 * Race: seats only grow (nothing deletes room_players rows), so seats are 0..n-1 and the new
 * seat is n. Two players taking the last seat both try the same seat number, and the
 * unique (room_id, seat) constraint lets only one insert through. The loser re-reads and gets
 * "room_full" (or a seat, if one is still free), so a four-seat room never seats five.
 *
 * Race with a game start: the lobby check above is only a fast path. The real guard is the
 * room_players_lobby_only trigger (migration 0014), which refuses the insert once the start route
 * has claimed the room (status "playing"); that refusal comes back here as "not_in_lobby".
 */
export async function seatPlayer(
  db: SupabaseClient,
  room: { code: string } | { id: string },
  profileId: string,
): Promise<SeatResult> {
  const query = db.from("rooms").select("id, status, host_id");
  const { data: found, error: roomErr } = await ("code" in room
    ? query.eq("code", room.code)
    : query.eq("id", room.id)
  ).maybeSingle();

  if (roomErr || !found) return { ok: false, reason: "room_not_found" };
  if (found.status !== "lobby") return { ok: false, reason: "not_in_lobby" };

  const roomId: string = found.id;
  const hostId: string | null = found.host_id ?? null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { data: players, error: playersErr } = await db
      .from("room_players")
      .select("profile_id, seat")
      .eq("room_id", roomId)
      .order("seat", { ascending: true });

    if (playersErr || !players) return { ok: false, reason: "players_failed" };

    // Already seated: idempotent success, no second row and no broadcast.
    if (players.some((p) => p.profile_id === profileId)) return { ok: true, roomId };

    if (players.length >= MAX_PLAYERS) return { ok: false, reason: "room_full" };

    const nextSeat = players.length === 0 ? 0 : Math.max(...players.map((p) => p.seat)) + 1;

    const { error: insertErr } = await db
      .from("room_players")
      .insert({ room_id: roomId, profile_id: profileId, seat: nextSeat });

    if (!insertErr) {
      // DEV-571: the host counts as the inviter of a newly created account (best effort).
      await recordInviter(db, profileId, hostId);
      await broadcast(`room:${roomId}`, "lobby", {});
      return { ok: true, roomId };
    }

    // A start claimed the room between our check and this insert: the database trigger
    // (migration 0014) refuses the seat, so nobody joins a game that is already dealt.
    if (isNotInLobbyError(insertErr)) return { ok: false, reason: "not_in_lobby" };

    if (insertErr.code !== UNIQUE_VIOLATION) {
      console.error("room_players join error", insertErr);
      return { ok: false, reason: "join_failed" };
    }
    // Lost a race for this seat (or a double tap seated us already): read again.
  }

  console.error("room_players join: gave up after repeated seat conflicts", roomId);
  return { ok: false, reason: "join_failed" };
}
