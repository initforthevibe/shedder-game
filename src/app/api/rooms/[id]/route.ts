import { NextResponse } from "next/server";
import { roomConfigFromFields } from "@/lib/game/roomConfigRequest";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { parseSeriesField, seriesStartedAfterEdit } from "@/lib/game/series";
import { parseRailEnabledField } from "@/lib/rail/roomField";
import { requireUser, jsonError, broadcast, createServiceClient, rateLimit } from "@/lib/game/api";

/**
 * The host changes the table's rules while the room is still in the lobby (DEV-566). The body is
 * the create request (`POST /api/rooms`): preset or custom table or saved ruleset, turn timer,
 * house rules. The update only lands while `status` is still "lobby" and the caller is the host,
 * and the start route reads the ruleset from its own claim, so a deal never uses rules the lobby
 * did not show. The optional `series` flag (DEV-541) turns the SHIT series on or off with the same save.
 * The optional `railEnabled` flag lets league members watch the table (league rail, default on); like
 * everything here it is host-only and lobby-only, so the rail is never switched mid-game.
 * Everyone in the room hears a `lobby` broadcast and refreshes.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`room-edit:${user.id}`, 30, 60))) {
    return jsonError(429, "too many changes: try again in a minute");
  }

  const { id: roomId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  const db = createServiceClient();
  const { data: room, error: roomErr } = await db
    .from("rooms")
    .select("id, host_id, status, league_id, series_started_at")
    .eq("id", roomId)
    .maybeSingle();
  if (roomErr || !room) return jsonError(404, "room not found");
  if (room.host_id !== user.id) return jsonError(403, "only the host can change the table");
  if (room.status !== "lobby") return jsonError(409, "room is not in lobby");

  const seriesField = parseSeriesField(fields.series);
  if (!seriesField.ok) return jsonError(422, "series must be true or false");
  const seriesStartedAt = seriesStartedAfterEdit(seriesField.series, room.series_started_at ?? null, new Date());

  const railField = parseRailEnabledField(fields.railEnabled);
  if (!railField.ok) return jsonError(422, "railEnabled must be true or false");

  if (room.league_id && fields.tableTricks === true) return jsonError(422, "Tricks are only available in private rooms");
  const built = await roomConfigFromFields(db, user.id, fields);
  if (!built.ok) return jsonError(built.status, built.error);

  // Conditional on the lobby: a start that claimed the room in between wins and this changes nothing.
  const { data: updated, error: updateErr } = await db
    .from("rooms")
    .update({
      ruleset: built.config,
      ...(seriesStartedAt !== undefined ? { series_started_at: seriesStartedAt } : {}),
      ...(railField.railEnabled !== undefined ? { rail_enabled: railField.railEnabled } : {}),
    })
    .eq("id", roomId)
    .eq("host_id", user.id)
    .eq("status", "lobby")
    .select("id");
  if (updateErr) {
    console.error("room ruleset update error", updateErr);
    return jsonError(500, "failed to change the table");
  }
  if (!updated || updated.length === 0) return jsonError(409, "room is not in lobby");

  await broadcast(`room:${roomId}`, "lobby", {});
  return NextResponse.json({ ok: true });
}
