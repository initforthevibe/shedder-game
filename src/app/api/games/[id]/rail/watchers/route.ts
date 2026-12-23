import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { RAIL_WATCHERS_PER_MINUTE } from "@/lib/rail/limits";
import { isSeated, loadRailGame, railNotFound, railWatchers } from "@/lib/rail/data";

/**
 * How many league members are watching this game, for the players at the table (the small "N
 * watching" chip). Seated players only: everybody else, an unknown game and a finished game get the
 * uniform 404. The count is a number and nothing else (no names).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: gameId } = await params;
  if (!(await rateLimit(`rail-watchers:${user.id}`, RAIL_WATCHERS_PER_MINUTE, 60))) return jsonError(429, "slow down");

  const db = createServiceClient();
  const game = await loadRailGame(db, gameId, false);
  if (!game || game.status !== "playing") return railNotFound();
  if ((await isSeated(db, game.room_id, user.id)) !== true) return railNotFound();

  const counts = await railWatchers(db, [game.id]);
  if (!counts) return jsonError(500, "could not load");
  return NextResponse.json({ watchers: counts.get(game.id) ?? 0 }, { headers: { "Cache-Control": "private, no-store" } });
}
