import { NextResponse } from "next/server";
import { roomConfigFromFields } from "@/lib/game/roomConfigRequest";
import { parseSeriesField, seriesStartedAfterEdit } from "@/lib/game/series";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  if (!(await rateLimit(`room-create:${user.id}`, 10, 60))) {
    return jsonError(429, "too many rooms — try again in a minute");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }

  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const db = createServiceClient();
  const built = await roomConfigFromFields(db, user.id, fields);
  if (!built.ok) return jsonError(built.status, built.error);
  const config = built.config;
  const seriesField = parseSeriesField(fields.series);
  if (!seriesField.ok) return jsonError(422, "series must be true or false");
  const seriesStartedAt = seriesStartedAfterEdit(seriesField.series, null, new Date());

  // Insert room row
  const { data: room, error: roomErr } = await db
    .from("rooms")
    .insert({ host_id: user.id, ruleset: config, ...(seriesStartedAt ? { series_started_at: seriesStartedAt } : {}) })
    .select("id, code")
    .single();

  if (roomErr || !room) {
    console.error("room insert error", roomErr);
    return jsonError(500, "failed to create room");
  }

  // Insert host as seat 0
  const { error: playerErr } = await db
    .from("room_players")
    .insert({ room_id: room.id, profile_id: user.id, seat: 0 });

  if (playerErr) {
    console.error("room_players insert error", playerErr);
    return jsonError(500, "failed to seat host");
  }

  return NextResponse.json({ id: room.id, code: room.code }, { status: 201 });
}
