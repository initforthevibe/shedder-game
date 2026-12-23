import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameState } from "@/engine";
import { isMember } from "@/lib/game/leagues";
import { allWithinLimits, type JoinLimit } from "@/lib/game/joinLimits";
import { shownAvatar } from "@/lib/avatars";
import { isUuid } from "@/lib/realtime/topics";
import {
  MAX_RAIL_GAMES_PER_VIEWER, MAX_RAIL_VIEWERS_PER_GAME, RAIL_OPEN_PER_10_MIN, RAIL_OPEN_PER_ADDRESS,
  RAIL_OPEN_WINDOW_SECONDS,
} from "./limits";
import { MAX_RAIL_OUTSIDERS_PER_GAME, RAIL_OUTSIDER_OPEN_PER_10_MIN } from "@/lib/leagues/limits";
import type { LivePlayer } from "./liveNow";

// Server-side helpers of the league rail routes (migration 0035). Service client only; every
// function answers from the database, never from what the caller claims.

type Db = Pick<SupabaseClient, "from" | "rpc">;

/**
 * THE answer for everything a member-facing rail route refuses: unknown id, a room that is not a
 * league room, the rail switched off, a non-member, a stranger seated at the table, a game that is
 * not being played. One status, one body, no headers that vary, so the route is no oracle.
 */
export function railNotFound(): NextResponse {
  return NextResponse.json({ error: "not found" }, { status: 404 });
}

/** The row of a game the rail routes read. `state` only when asked (the heartbeat does not need it). */
export interface RailGameRow {
  id: string;
  room_id: string;
  status: string;
  version: number;
  state?: GameState;
}

export async function loadRailGame(db: Db, gameId: string, withState: boolean): Promise<RailGameRow | null> {
  if (!isUuid(gameId)) return null;
  const { data, error } = await db
    .from("games")
    .select(withState ? "id, room_id, status, version, state" : "id, room_id, status, version")
    .eq("id", gameId)
    .maybeSingle<RailGameRow>();
  if (error || !data) return null;
  return data;
}

/**
 * May this player receive the rail of this room (`chat` false) or take part in its rail chat
 * (`chat` true)? Asks the same SQL function the realtime policy uses (rail_access, migration 0035):
 * league room, rail on, game playing, every seated player a league member, and the caller a member
 * who is not seated (chat: a seated player too). Fails closed on any error.
 */
export async function railAccess(db: Db, roomId: string, userId: string, chat: boolean): Promise<boolean> {
  if (!isUuid(roomId) || !isUuid(userId)) return false;
  const { data, error } = await db.rpc("rail_access", { p_room: roomId, p_uid: userId, p_chat: chat });
  if (error) {
    console.error("rail_access failed", error.message);
    return false;
  }
  return data === true;
}

/** True when the player is seated in the room. Null on a database error (callers fail closed). */
export async function isSeated(db: Db, roomId: string, userId: string): Promise<boolean | null> {
  const { data, error } = await db
    .from("room_players")
    .select("profile_id")
    .eq("room_id", roomId)
    .eq("profile_id", userId)
    .maybeSingle();
  if (error) return null;
  return !!data;
}

export type TouchOutcome = "new" | "seen" | "full" | "busy";

/** Register or refresh one viewer (rail_touch, migration 0035). Null on a database error. */
export async function touchRail(
  db: Db, gameId: string, userId: string, isOutsider = false,
): Promise<{ outcome: TouchOutcome; watchers: number } | null> {
  // Privacy tiers (migration 0036): EVERY touch says whether the caller is an outsider (not a member
  // of the room's league) and passes the outsider cap, so at most 15 of the 25 places go to
  // outsiders and a viewer whose status changes (joined the league) flips the flag on the next beat.
  const { data, error } = await db.rpc("rail_touch", {
    p_game: gameId, p_profile: userId, p_cap: MAX_RAIL_VIEWERS_PER_GAME, p_per_viewer: MAX_RAIL_GAMES_PER_VIEWER,
    p_is_outsider: isOutsider, p_outsider_cap: MAX_RAIL_OUTSIDERS_PER_GAME,
  });
  if (error) {
    console.error("rail_touch failed", error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { outcome?: string; watchers?: number } | undefined;
  if (!row || (row.outcome !== "new" && row.outcome !== "seen" && row.outcome !== "full" && row.outcome !== "busy")) return null;
  return { outcome: row.outcome, watchers: Number(row.watchers ?? 0) };
}

/** Remove one viewer row. Never throws; nothing to report to the caller either way. */
export async function leaveRail(db: Db, gameId: string, userId: string): Promise<void> {
  const { error } = await db.from("rail_viewers").delete().eq("game_id", gameId).eq("profile_id", userId);
  if (error) console.error("rail leave failed", error.message);
}

/** Live viewer counts of several games (rail_count). Games without viewers are absent (read as 0). */
export async function railWatchers(db: Db, gameIds: string[]): Promise<Map<string, number> | null> {
  if (gameIds.length === 0) return new Map();
  const { data, error } = await db.rpc("rail_count", { p_games: gameIds });
  if (error) {
    console.error("rail_count failed", error.message);
    return null;
  }
  const out = new Map<string, number>();
  for (const row of (data ?? []) as { game_id: string; watchers: number }[]) out.set(row.game_id, Number(row.watchers));
  return out;
}

/** The limiter keys for one NEW viewer (a viewer row that did not exist yet). The address check is skipped when unknown. */
export function railOpenLimits(userId: string, address: string | null, outsider = false): JoinLimit[] {
  const limits: JoinLimit[] = outsider
    ? [{ key: `rail-open-outsider:${userId}`, limit: RAIL_OUTSIDER_OPEN_PER_10_MIN, windowSeconds: RAIL_OPEN_WINDOW_SECONDS }]
    : [{ key: `rail-open:${userId}`, limit: RAIL_OPEN_PER_10_MIN, windowSeconds: RAIL_OPEN_WINDOW_SECONDS }];
  if (address) {
    limits.push({ key: `rail-open-ip:${address}`, limit: RAIL_OPEN_PER_ADDRESS, windowSeconds: RAIL_OPEN_WINDOW_SECONDS });
  }
  return limits;
}

export type OpenRailResult =
  | { kind: "not_found" }
  | { kind: "ended" }
  | { kind: "full" }
  | { kind: "busy" }
  | { kind: "limited" }
  | { kind: "error" }
  | { kind: "ok"; game: RailGameRow; watchers: number };

/**
 * A league member who is not seated and whose league owns the room: the only people told that a game
 * "ended" (rather than the uniform not-found). Game ids are unguessable uuids, and this is asked
 * only for a game that is no longer being played.
 */
async function mayLearnItEnded(db: Db, roomId: string, userId: string): Promise<boolean> {
  const { data: room } = await db.from("rooms").select("league_id").eq("id", roomId).maybeSingle<{ league_id: string | null }>();
  if (!room?.league_id) return false;
  if (!(await isMember(db as SupabaseClient, room.league_id, userId))) return false;
  return (await isSeated(db, roomId, userId)) === false;
}

/**
 * The shared core of "open the rail" (GET /api/games/[id]/rail) and "still here" (the heartbeat):
 * game exists and is being played, caller may rail it, a viewer place is free, and a NEW viewer is
 * within the open limits. A refusal before the place is taken is always `not_found` (identical for
 * every reason); `full` and `busy` are only ever reached by someone who passed the access check.
 */
export async function openRail(
  db: Db,
  userId: string,
  gameId: string,
  opts: {
    withState: boolean;
    address: string | null;
    check: (key: string, limit: number, windowSeconds: number) => Promise<boolean>;
  },
): Promise<OpenRailResult> {
  const game = await loadRailGame(db, gameId, opts.withState);
  if (!game) return { kind: "not_found" };

  if (game.status !== "playing") {
    return (await mayLearnItEnded(db, game.room_id, userId)) ? { kind: "ended" } : { kind: "not_found" };
  }
  if (!(await railAccess(db, game.room_id, userId, false))) return { kind: "not_found" };

  // Outsider = passed the access check without being seated (railAccess(chat=false) refuses seated
  // players) and without membership of the room's league. Decided here on every call, heartbeat too.
  const { data: room, error: roomError } = await db
    .from("rooms").select("league_id").eq("id", game.room_id).maybeSingle<{ league_id: string | null }>();
  if (roomError || !room?.league_id) return { kind: "error" };
  const outsider = !(await isMember(db as SupabaseClient, room.league_id, userId));

  const touched = await touchRail(db, game.id, userId, outsider);
  if (!touched) return { kind: "error" };
  if (touched.outcome === "full") return { kind: "full" };
  if (touched.outcome === "busy") return { kind: "busy" };
  if (touched.outcome === "new" && !(await allWithinLimits(railOpenLimits(userId, opts.address, outsider), opts.check))) {
    await leaveRail(db, game.id, userId);
    return { kind: "limited" };
  }
  return { kind: "ok", game, watchers: touched.watchers };
}

/** The players of several rooms, in seat order, as the live list shows them (name and picture only). */
export async function loadLivePlayers(db: Db, roomIds: string[]): Promise<Map<string, LivePlayer[]> | null> {
  const out = new Map<string, LivePlayer[]>();
  if (roomIds.length === 0) return out;
  const { data, error } = await db
    .from("room_players")
    .select("room_id, seat, profile:profiles(id, display_name, avatar, avatar_upload_status, avatar_upload_token)")
    .in("room_id", roomIds)
    .order("seat", { ascending: true });
  if (error) {
    console.error("rail live players failed", error.message);
    return null;
  }
  for (const row of (data ?? []) as unknown as {
    room_id: string;
    profile: LiveProfileRow | LiveProfileRow[] | null;
  }[]) {
    const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
    if (!profile) continue;
    const list = out.get(row.room_id) ?? [];
    list.push({ profileId: profile.id, name: profile.display_name ?? "Player", avatar: shownAvatar(profile) ?? "♠" });
    out.set(row.room_id, list);
  }
  return out;
}

interface LiveProfileRow {
  id: string;
  display_name: string | null;
  avatar: string | null;
  avatar_upload_status: string | null;
  avatar_upload_token: string | null;
}
