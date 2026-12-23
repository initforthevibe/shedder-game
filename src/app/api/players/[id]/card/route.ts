import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadPlayerCard } from "@/lib/achievements/playerCard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The profile popup's data (DEV-578): member since, games played and the three most recent
 * achievements of a player. Allowed for yourself and for a player seated in a room you are seated
 * in; anything else (not allowed, unknown, removed) is the same 404, so accounts are not revealed.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  if (!UUID.test(id)) return jsonError(404, "not found");

  // 30 lookups per minute per viewer (the popup opens on a tap).
  if (!(await rateLimit(`player-card:${user.id}`, 30, 60))) return jsonError(429, "slow down");

  const result = await loadPlayerCard(createServiceClient(), user.id, id);
  if (result.status === "notFound") return jsonError(404, "not found");
  if (result.status === "error") return jsonError(500, "could not load");
  return NextResponse.json(result.card, { headers: { "Cache-Control": "private, max-age=30" } });
}
