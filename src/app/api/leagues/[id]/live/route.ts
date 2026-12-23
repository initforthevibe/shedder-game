import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadLeagueCore } from "@/lib/leagues/requestsLoad";
import { isMember } from "@/lib/game/leagues";
import { leagueAccess, viewerOf } from "@/lib/leagues/visibility";
import { isUuid } from "@/lib/realtime/topics";
import { RAIL_LIVE_PER_MINUTE } from "@/lib/rail/limits";
import { loadLivePlayers, railNotFound, railWatchers } from "@/lib/rail/data";
import { shapeLiveGames, type RailLiveRow } from "@/lib/rail/liveNow";

/**
 * "Live now" (spec 2.2): the league's games the caller may rail right now: a member, or an outsider of
 * a Public league whose admin confirmed outsider watching (`leagueAccess`). Everyone else and an
 * unknown league get the same uniform 404. Each game: id, start time, the players (name and picture, in seat
 * order), the ruleset label and level, the viewer count. No room code, no room id. A game appears
 * only when it passes the same rule as the realtime policy (`rail_room_ok`: rail on, game playing,
 * every seated player a league member). The client polls every 15 s; there is no realtime for the index.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: leagueId } = await params;
  if (!isUuid(leagueId)) return railNotFound();
  if (!(await rateLimit(`rail-live:${user.id}`, RAIL_LIVE_PER_MINUTE, 60))) return jsonError(429, "slow down");

  const db = createServiceClient();
  // The privacy matrix decides (visibility.ts): members always; outsiders only of a Public league
  // the admin confirmed for watching. Everything else is the uniform 404.
  const league = await loadLeagueCore(db, leagueId);
  if (!league) return railNotFound();
  const memberOf = await isMember(db, leagueId, user.id);
  const access = leagueAccess(league.visibility, league.railPublicAt, viewerOf(memberOf, league.adminId === user.id));
  if (!access.live) return railNotFound();

  const { data, error } = await db.rpc("rail_live", { p_league: leagueId });
  if (error) {
    console.error("rail_live failed", error.message);
    return jsonError(500, "could not load");
  }
  const rows = (data ?? []) as RailLiveRow[];

  const [players, watchers] = await Promise.all([
    loadLivePlayers(db, rows.map((r) => r.room_id)),
    railWatchers(db, rows.map((r) => r.game_id)),
  ]);
  if (!players || !watchers) return jsonError(500, "could not load");

  return NextResponse.json(
    { games: shapeLiveGames(rows, players, watchers) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
