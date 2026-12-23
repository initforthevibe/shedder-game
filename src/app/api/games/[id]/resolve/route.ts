import { NextResponse } from "next/server";
import { requireUserId, jsonError, createServiceClient } from "@/lib/game/api";
import { runAction } from "@/lib/game/moveLoop";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUserId();
  if (!user) return jsonError(401, "unauthorized");

  const { id: gameId } = await params;
  const db = createServiceClient();

  // Fetch game to get room_id for membership check
  const { data: game, error: gameErr } = await db
    .from("games")
    .select("id, room_id")
    .eq("id", gameId)
    .single<{ id: string; room_id: string }>();

  if (gameErr || !game) return jsonError(404, "game not found");

  // Require room membership
  const { data: membership } = await db
    .from("room_players")
    .select("seat")
    .eq("room_id", game.room_id)
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!membership) return jsonError(403, "you are not in this room");

  const result = await runAction(db, gameId, () => ({
    type: "resolveDeadline",
    at: Date.now(),
  }));

  if ("error" in result) {
    // 409 "game is finished" is fine — treat as ok for resolve
    if (result.status === 409) return NextResponse.json({ ok: true });
    return jsonError(result.status, result.error);
  }

  return NextResponse.json({ ok: true });
}
