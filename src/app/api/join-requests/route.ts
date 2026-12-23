import { NextResponse } from "next/server";
import { createServiceClient, jsonError, requireUser } from "@/lib/game/api";
import { listMyJoinRequests } from "@/lib/leagues/requestsLoad";

/**
 * The caller's own join requests for the "Your requests" section of `/leagues`: pending ones and
 * declined ones still in their cooldown. 200 `{ requests: [{ id, leagueId, leagueName, status:
 * "pending" | "declined", createdAt, cooldownUntil }] }`. Only the caller's rows, ever.
 */
export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const requests = await listMyJoinRequests(createServiceClient(), user.id);
  if (!requests) return jsonError(500, "could not load");
  return NextResponse.json({ requests }, { headers: { "Cache-Control": "private, no-store" } });
}
