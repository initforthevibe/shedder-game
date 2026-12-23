import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { isMember } from "@/lib/game/leagues";
import { isUuid } from "@/lib/realtime/topics";
import { leagueAccess, viewerOf } from "@/lib/leagues/visibility";
import { shownAvatar } from "@/lib/avatars";
import { rankLeaderboard } from "@/lib/leagues/ranking";
import { aggregateLeaderboard } from "@/lib/leagues/aggregate";

function windowStart(period: "month" | "year"): string {
  const now = new Date();
  const d =
    period === "year"
      ? new Date(Date.UTC(now.getUTCFullYear(), 0, 1))
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return d.toISOString();
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "League not found");

  const rawPeriod = req.nextUrl.searchParams.get("period") ?? "month";
  const period: "month" | "year" =
    rawPeriod === "year" ? "year" : "month";

  const db = createServiceClient();

  const { data: league, error } = await db
    .from("leagues")
    .select("id, visibility, admin_id, rail_public_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !league) return jsonError(404, "League not found");

  const memberOf = await isMember(db, id, user.id);

  // Standings follow the privacy matrix (visibility.ts): members always, outsiders only of a Public
  // league. Anything else is the same 404 as an unknown league (never 403), so the route is no oracle.
  const access = leagueAccess(league.visibility, league.rail_public_at, viewerOf(memberOf, league.admin_id === user.id));
  if (!access.standings) return jsonError(404, "League not found");

  const since = windowStart(period);

  const { data: results, error: resultsError } = await db
    .from("game_results")
    .select("profile_id, position, points, was_shithead")
    .eq("league_id", id)
    .gte("finished_at", since);

  if (resultsError) {
    console.error("Failed to load game results", resultsError);
    return jsonError(500, "Failed to load leaderboard");
  }

  // Players who deleted their account have a null profile_id: they are combined into one
  // "Removed player" row (src/lib/leagues/aggregate.ts).
  const profileIds = [
    ...new Set((results ?? []).map((r) => r.profile_id).filter((id): id is string => !!id)),
  ];

  if ((results ?? []).length === 0) {
    return NextResponse.json({ period, since, rows: [] });
  }

  const profileMap: Record<string, { display_name: string | null; avatar: string | null }> = {};
  if (profileIds.length > 0) {
    const { data: profiles, error: profilesError } = await db
      .from("profiles")
      .select("id, display_name, avatar, avatar_upload_status, avatar_upload_token")
      .in("id", profileIds);

    if (profilesError) {
      console.error("Failed to load profiles", profilesError);
      return jsonError(500, "Failed to load leaderboard profiles");
    }
    for (const p of profiles ?? []) {
      profileMap[p.id] = { display_name: p.display_name, avatar: shownAvatar(p) };
    }
  }

  // Order and shared ranks come from one pure rule: src/lib/leagues/ranking.ts
  const rows = rankLeaderboard(aggregateLeaderboard(results ?? [], profileMap));

  return NextResponse.json({ period, since, rows });
}
