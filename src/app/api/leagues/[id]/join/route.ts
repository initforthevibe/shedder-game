import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { clientAddress } from "@/lib/clientAddress";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { allWithinLimits, leagueJoinLimits } from "@/lib/game/joinLimits";
import { isMember } from "@/lib/game/leagues";
import { insertLeagueMember, joinFailureStatus } from "@/lib/leagues/join";
import { recordInviter } from "@/lib/invites/recordInviter";
import { isUuid } from "@/lib/realtime/topics";
import { allowsFreeJoin } from "@/lib/leagues/visibility";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!requestIsSameOrigin(req)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const limits = leagueJoinLimits("id", user.id, clientAddress(req.headers));
  if (!(await allWithinLimits(limits, rateLimit))) return jsonError(429, "too many attempts");

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "League not found");
  const db = createServiceClient();

  const { data: league, error } = await db
    .from("leagues")
    .select("id, visibility, admin_id")
    .eq("id", id)
    .maybeSingle();

  if (error || !league) return jsonError(404, "League not found");

  // A member who presses Join again is simply a member, at every level.
  const alreadyMember = await isMember(db, id, user.id);
  if (alreadyMember) {
    return NextResponse.json({ id: league.id, already: true }, { status: 200 });
  }

  // One tap only for Public leagues. By request and Invite only answer exactly like an unknown
  // league (404, one body), so this route says nothing about which levels exist behind an id.
  if (!allowsFreeJoin(league.visibility)) {
    return jsonError(404, "League not found");
  }

  // The database caps (100 members, 25 leagues per player) answer through insertLeagueMember.
  const outcome = await insertLeagueMember(db, id, user.id, "member");
  if (outcome !== "ok") {
    const failure = joinFailureStatus(outcome);
    return jsonError(failure.status, failure.error);
  }

  await recordInviter(db, user.id, league.admin_id);

  return NextResponse.json({ id: league.id }, { status: 200 });
}
