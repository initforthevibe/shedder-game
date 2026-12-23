import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { rulesetSummary } from "@/lib/game/leagues";
import { countPendingRequestsFor } from "@/lib/leagues/requestsLoad";

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const db = createServiceClient();

  const { data, error } = await db
    .from("league_members")
    .select("role, show_on_profile, league:leagues(id, name, visibility, ruleset)")
    .eq("profile_id", user.id);

  if (error) {
    console.error("Failed to fetch my leagues", error);
    return jsonError(500, "Failed to fetch leagues");
  }

  type LeagueRow = {
    id: string;
    name: string;
    visibility: string;
    ruleset: {
      deckCount: 1 | 2;
      cards: object;
      powers?: object;
      jokers?: number;
      timers: { turnMs: number };
    };
  };

  // One grouped read for the leagues this viewer ADMINS. `pendingRequests` is left out for everyone
  // else, and when the count fails (a missing chip is better than a wrong number).
  const adminIds = (data ?? [])
    .filter((row) => row.role === "admin")
    .map((row) => ((row.league as unknown) as LeagueRow).id);
  const pending = await countPendingRequestsFor(db, adminIds);

  const leagues = (data ?? []).map((row) => {
    const league = (row.league as unknown) as LeagueRow;
    return {
      id: league.id,
      name: league.name,
      visibility: league.visibility,
      role: row.role,
      showOnProfile: row.show_on_profile === true,
      ruleset: rulesetSummary(league.ruleset),
      ...(row.role === "admin" && pending ? { pendingRequests: pending.get(league.id) ?? 0 } : {}),
    };
  });

  return NextResponse.json({ leagues });
}
