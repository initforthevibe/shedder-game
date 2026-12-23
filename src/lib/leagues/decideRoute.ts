import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/realtime/topics";
import { joinFailureStatus } from "./join";
import { REQUEST_DECISIONS_PER_HOUR } from "./limits";
import { decideRequest, loadLeagueCore } from "./requestsLoad";

/**
 * The shared body of `POST /api/leagues/[id]/requests/[requestId]/accept` and `.../decline`:
 * league admin only (anyone else, an unknown league, a request of another league, a request that is
 * not pending, all the same 404), same-origin, idempotent (a repeat answers 200). Accept goes
 * through the one member insert, so a full league or a player in too many leagues is 409 and the
 * request stays pending.
 */
export async function decideRequestRoute(
  request: Request,
  params: Promise<{ id: string; requestId: string }>,
  decision: "accept" | "decline",
): Promise<Response> {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id, requestId } = await params;
  if (!isUuid(id) || !isUuid(requestId)) return jsonError(404, "not found");

  if (!(await rateLimit(`league-request-decide:${user.id}`, REQUEST_DECISIONS_PER_HOUR, 3600))) {
    return jsonError(429, "slow down");
  }

  const db = createServiceClient();
  const league = await loadLeagueCore(db, id);
  if (!league || league.adminId !== user.id) return jsonError(404, "not found");

  const outcome = await decideRequest(db, league, requestId, decision);
  if (outcome === "ok" || outcome === "already") {
    return NextResponse.json({ status: decision === "accept" ? "accepted" : "declined" });
  }
  if (outcome === "not_found") return jsonError(404, "not found");
  const failure = joinFailureStatus(outcome);
  return jsonError(failure.status, failure.error);
}
