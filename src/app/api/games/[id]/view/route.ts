import { NextResponse } from "next/server";
import type { GameState } from "@/engine";
import { requireUserId, jsonError, createServiceClient } from "@/lib/game/api";
import { playerViewBody } from "@/lib/game/playerViews";
import { createServerTimer } from "@/lib/game/serverTiming";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const timer = createServerTimer();
  const user = await requireUserId();
  if (!user) return jsonError(401, "unauthorized");

  const { id: gameId } = await params;
  const db = createServiceClient();

  // Fetch the game (service client bypasses RLS)
  const { data: game, error: gameErr } = await timer.time("load", async () =>
    db
      .from("games")
      .select("id, room_id, state, status")
      .eq("id", gameId)
      .single<{ id: string; room_id: string; state: GameState; status: string }>());

  if (gameErr || !game) return jsonError(404, "game not found");

  // 403 unless the user is in room_players for this game's room
  const { data: membership } = await timer.time("membership", async () =>
    db
      .from("room_players")
      .select("seat")
      .eq("room_id", game.room_id)
      .eq("profile_id", user.id)
      .maybeSingle());

  if (!membership) return jsonError(403, "you are not in this room");

  // The same function builds the per-player broadcast, so a pushed view equals a fetched one.
  const body = await timer.time("view", () => playerViewBody(game.state, user.id, Date.now()));
  return NextResponse.json(body, { headers: { "Server-Timing": timer.header() } });
}
