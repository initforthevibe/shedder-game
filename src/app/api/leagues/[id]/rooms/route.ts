import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { oneDeck } from "@/lib/game/config";
import { isMember } from "@/lib/game/leagues";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  const db = createServiceClient();

  // Load the league — 404 if it doesn't exist
  const { data: league, error: leagueErr } = await db
    .from("leagues")
    .select("id, ruleset")
    .eq("id", id)
    .maybeSingle();

  if (leagueErr || !league) {
    return jsonError(404, "league not found");
  }

  // Must be a member to start a league game
  const member = await isMember(db, id, user.id);
  if (!member) return jsonError(403, "you are not a member of this league");

  // Insert room locked to the league's stored ruleset — never client-supplied
  const { data: room, error: roomErr } = await db
    .from("rooms")
    .insert({ host_id: user.id, league_id: id, ruleset: oneDeck(league.ruleset) })
    .select("id, code")
    .single();

  if (roomErr || !room) {
    console.error("league room insert error", roomErr);
    return jsonError(500, "failed to create room");
  }

  // Seat host at seat 0
  const { error: playerErr } = await db
    .from("room_players")
    .insert({ room_id: room.id, profile_id: user.id, seat: 0 });

  if (playerErr) {
    console.error("room_players insert error (league room)", playerErr);
    // Best-effort cleanup: delete the orphaned room
    await db.from("rooms").delete().eq("id", room.id);
    return jsonError(500, "failed to seat host");
  }

  return NextResponse.json({ id: room.id, code: room.code }, { status: 201 });
}
