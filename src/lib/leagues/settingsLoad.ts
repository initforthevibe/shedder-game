import type { SupabaseClient } from "@supabase/supabase-js";
import type { LeagueLevel } from "./visibility";

/**
 * One transaction (the SQL function `set_league_level`, migration 0036, service role only): sets the
 * level, stamps or clears `rail_public_at`, rotates the invite code when the league leaves Public,
 * closes pending join requests, and removes the rail viewers who are not members when outsiders lose
 * the rail. Returns the new code, the new stamp and the playing rooms whose outsiders must be told
 * (`ended`). Null on an error.
 */
export async function applyLeagueLevel(
  db: SupabaseClient,
  leagueId: string,
  level: LeagueLevel,
  railPublic: boolean | null,
): Promise<{ inviteCode: string; railPublicAt: string | null; endedRooms: string[] } | null> {
  const { data, error } = await db.rpc("set_league_level", {
    p_league: leagueId,
    p_visibility: level,
    p_rail_public: railPublic,
  });
  if (error) {
    console.error("league settings failed", error.code);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { new_invite_code: string; new_rail_public_at: string | null; ended_rooms: string[] | null }
    | null
    | undefined;
  if (!row) return null;
  return {
    inviteCode: row.new_invite_code,
    railPublicAt: row.new_rail_public_at ?? null,
    endedRooms: row.ended_rooms ?? [],
  };
}
