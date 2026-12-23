import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { declineAllInvitations } from "@/lib/leagues/invitesLoad";
import { DECLINE_ALL_PER_10_MIN } from "@/lib/leagues/limits";

/**
 * Decline every pending league invitation of the signed-in player (DEV-587). There is no id
 * parameter: it only ever touches the caller's own invitations. The 7-day re-invite cooldown
 * applies exactly as for a single decline.
 */
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`invitation-decline-all:${user.id}`, DECLINE_ALL_PER_10_MIN, 600))) {
    return jsonError(429, "slow down");
  }

  const declined = await declineAllInvitations(createServiceClient(), user.id);
  if (declined === null) return jsonError(500, "could not answer");
  return NextResponse.json({ declined }, { headers: { "Cache-Control": "private, no-store" } });
}
