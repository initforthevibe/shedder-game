import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient } from "@/lib/game/api";
import { runAction } from "@/lib/game/moveLoop";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id: gameId } = await params;
  const db = createServiceClient();

  const { data: game, error: gameErr } = await db
    .from("games")
    .select("id, room_id")
    .eq("id", gameId)
    .single<{ id: string; room_id: string }>();

  if (gameErr || !game) return jsonError(404, "game not found");

  const { data: room } = await db
    .from("rooms")
    .select("host_id")
    .eq("id", game.room_id)
    .maybeSingle<{ host_id: string }>();

  if (!room || room.host_id !== user.id) {
    return jsonError(403, "only the host can force start");
  }

  const result = await runAction(db, gameId, () => ({
    type: "forceStartSwap",
    at: Date.now(),
  }));

  if ("error" in result) {
    // 409 "game is finished" / already-started is fine — treat as ok
    if (result.status === 409) return NextResponse.json({ ok: true });
    return jsonError(result.status, result.error);
  }

  return NextResponse.json({ ok: true });
}
