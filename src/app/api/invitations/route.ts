import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadMyInvitations } from "@/lib/leagues/invitesLoad";

/**
 * The signed-in player's pending league invitations (DEV-585): league name, who invited, when.
 * Nobody can ask for another player's list: there is no id parameter.
 */
export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`invitations-list:${user.id}`, 60, 60))) return jsonError(429, "slow down");

  const invitations = await loadMyInvitations(createServiceClient(), user.id);
  if (!invitations) return jsonError(500, "could not load");
  return NextResponse.json({ invitations }, { headers: { "Cache-Control": "private, no-store" } });
}
