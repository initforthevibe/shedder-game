import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadPlayerProfile } from "@/lib/follows/load";
import { isUuid } from "@/lib/follows/rules";

/**
 * A friend's profile (DEV-580): counts, stats, achievements and "you vs them". Allowed for yourself,
 * a player you follow or who follows you, and a player you have played with; anything else (not
 * allowed, unknown, removed) is the same 404. Never lists their followers or following.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");
  if (!(await rateLimit(`player-profile:${user.id}`, 30, 60))) return jsonError(429, "slow down");

  const result = await loadPlayerProfile(createServiceClient(), user.id, id);
  if (result.status === "notFound") return jsonError(404, "not found");
  if (result.status === "error") return jsonError(500, "could not load");
  return NextResponse.json(result.profile, { headers: { "Cache-Control": "private, no-store" } });
}
