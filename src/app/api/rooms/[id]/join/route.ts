import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { seatPlayer, type SeatFailure } from "@/lib/game/seatPlayer";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isRoomId, type RoomJoinErrorCode } from "@/lib/game/roomInvite";

// Errors are codes; the invite screen maps them to fixed text (roomJoinErrorMessage).
const FAILURES: Record<SeatFailure, [number, RoomJoinErrorCode]> = {
  room_not_found: [404, "room_not_found"],
  not_in_lobby: [409, "not_in_lobby"],
  room_full: [409, "room_full"],
  players_failed: [500, "join_failed"],
  join_failed: [500, "join_failed"],
};

/**
 * Takes a seat from the shared room link (/room/<id>), after the one-tap "Join table".
 * POST only: opening, previewing or prefetching the link never seats anyone. The room id
 * (a UUID) is the capability, the same way the six-character code is for /api/rooms/join;
 * both go through seatPlayer, so the lobby, cap, idempotence and broadcast rules match.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  if (!isRoomId(id)) return jsonError(404, "room_not_found");

  const result = await seatPlayer(createServiceClient(), { id }, user.id);
  if (!result.ok) return jsonError(...FAILURES[result.reason]);

  return NextResponse.json({ id: result.roomId });
}
