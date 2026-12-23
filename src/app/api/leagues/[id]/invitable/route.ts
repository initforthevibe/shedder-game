import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { isMember } from "@/lib/game/leagues";
import { isUuid } from "@/lib/follows/rules";
import { loadInvitable } from "@/lib/leagues/invitesLoad";
import { MAX_LEAGUE_MEMBERS } from "@/lib/leagues/limits";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Friends the signed-in MEMBER may invite to this league (DEV-585): players they follow, who follow
 * them, or who played with them, minus members. Rows with `inviteId` already have a pending invite.
 * A non-member and an unknown league get the same 404.
 */
export async function GET(_request: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");
  if (!(await rateLimit(`league-invitable:${user.id}`, 60, 60))) return jsonError(429, "slow down");

  const db = createServiceClient();
  if (!(await isMember(db, id, user.id))) return jsonError(404, "not found");
  const data = await loadInvitable(db, id, user.id);
  if (!data) return jsonError(500, "could not load");
  return NextResponse.json(
    { friends: data.rows, memberCount: data.memberCount, maxMembers: MAX_LEAGUE_MEMBERS },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
