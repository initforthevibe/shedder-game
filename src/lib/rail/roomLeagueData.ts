import type { SupabaseClient } from "@supabase/supabase-js";
import { roomLeagueRailOf, type RoomLeagueRail } from "./lobbyNotice";

/**
 * The league facts the room page needs for the watching copy: the league's level, whether outsider
 * watching is confirmed (`rail_public_at`, never browser-readable, so this runs on the SERVICE client)
 * and whether a seated player is not a league member. Call it only after the room page's membership
 * check: the result goes to seated players and nobody else.
 *
 * A failed read falls back to the strictest claim the old copy made (members only, nobody foreign at
 * the table) and logs a code only, so a hiccup never says outsiders can watch.
 */
export async function loadRoomLeagueRail(
  db: SupabaseClient,
  leagueId: string,
  railEnabled: boolean,
  seatedIds: readonly string[],
): Promise<RoomLeagueRail> {
  const [league, members] = await Promise.all([
    db.from("leagues").select("visibility, rail_public_at").eq("id", leagueId).maybeSingle(),
    db.from("league_members").select("profile_id").eq("league_id", leagueId).in("profile_id", [...seatedIds]),
  ]);
  if (league.error || !league.data) {
    console.warn("room page: could not read the league for the rail copy", league.error?.code);
    return roomLeagueRailOf({ railEnabled, visibility: null, railPublicAt: null, outsiderSeated: false });
  }
  let outsiderSeated = false;
  if (members.error) {
    console.warn("room page: could not read league members for the rail copy", members.error.code);
  } else {
    const memberIds = new Set(((members.data ?? []) as { profile_id: string }[]).map((m) => m.profile_id));
    outsiderSeated = seatedIds.some((id) => !memberIds.has(id));
  }
  return roomLeagueRailOf({
    railEnabled,
    visibility: league.data.visibility,
    railPublicAt: league.data.rail_public_at ?? null,
    outsiderSeated,
  });
}
