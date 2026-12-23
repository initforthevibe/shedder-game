import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { rulesetSummary } from "@/lib/game/leagues";
import { BROWSE_LIMIT } from "@/lib/leagues/limits";
import { PUBLIC_LEVEL } from "@/lib/leagues/visibility";

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const db = createServiceClient();

  const { data: leagues, error } = await db
    .from("leagues")
    .select("id, name, ruleset")
    .eq("visibility", PUBLIC_LEVEL);

  if (error) {
    console.error("Failed to load public leagues", error);
    return jsonError(500, "Failed to load public leagues");
  }

  if (!leagues || leagues.length === 0) {
    return NextResponse.json({ leagues: [] });
  }

  const leagueIds = leagues.map((l) => l.id);

  const { data: memberRows, error: memberError } = await db
    .from("league_members")
    .select("league_id")
    .in("league_id", leagueIds);

  if (memberError) {
    console.error("Failed to load member counts", memberError);
    return jsonError(500, "Failed to load member counts");
  }

  // Aggregate member counts in JS
  const countMap: Record<string, number> = {};
  for (const row of memberRows ?? []) {
    countMap[row.league_id] = (countMap[row.league_id] ?? 0) + 1;
  }

  // The directory lists Public leagues only: never By request or Invite only (a listing would make
  // their rosters enumerable). Busiest first, then by name, at most BROWSE_LIMIT rows.
  const result = leagues
    .map((l) => ({
      id: l.id,
      name: l.name,
      ruleset: rulesetSummary(l.ruleset),
      memberCount: countMap[l.id] ?? 0,
    }))
    .sort((a, b) => {
      if (b.memberCount !== a.memberCount) return b.memberCount - a.memberCount;
      return a.name.localeCompare(b.name);
    })
    .slice(0, BROWSE_LIMIT);

  return NextResponse.json({ leagues: result });
}
