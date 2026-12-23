import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { loadSeries } from "@/lib/game/seriesData";

/**
 * The room's SHIT series (DEV-541) for the game-over screen: `{ on, letters, over, officialShitheadId }`.
 * Letters are derived from the room's finished games since `rooms.series_started_at`. Seated
 * players only. `on: false` when the room runs no series.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: roomId } = await params;

  const db = createServiceClient();
  const { data: seat } = await db
    .from("room_players")
    .select("seat")
    .eq("room_id", roomId)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (!seat) return jsonError(404, "room not found");

  const { data: room } = await db.from("rooms").select("series_started_at").eq("id", roomId).maybeSingle();
  if (!room) return jsonError(404, "room not found");
  if (!room.series_started_at) {
    return NextResponse.json({ on: false, letters: {}, over: false, officialShitheadId: null });
  }

  const series = await loadSeries(db, roomId, room.series_started_at);
  if (!series) return jsonError(500, "failed to read the series");
  return NextResponse.json({ on: true, ...series }, { headers: { "Cache-Control": "no-store" } });
}
