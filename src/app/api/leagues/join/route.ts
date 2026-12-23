import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { clientAddress } from "@/lib/clientAddress";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { allWithinLimits, leagueJoinLimits } from "@/lib/game/joinLimits";
import { isMember } from "@/lib/game/leagues";
import { insertLeagueMember, joinFailureStatus } from "@/lib/leagues/join";
import { recordInviter } from "@/lib/invites/recordInviter";

export async function POST(req: NextRequest) {
  if (!requestIsSameOrigin(req)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  // The invite code is the only secret: limit guesses per player and per address.
  const limits = leagueJoinLimits("code", user.id, clientAddress(req.headers));
  if (!(await allWithinLimits(limits, rateLimit))) return jsonError(429, "too many attempts");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }

  const { code } = body as Record<string, unknown>;
  const trimmedCode = typeof code === "string" ? code.trim() : "";
  if (!trimmedCode) {
    return jsonError(422, "code is required");
  }

  const db = createServiceClient();

  const { data: league } = await db
    .from("leagues")
    .select("id, admin_id")
    .eq("invite_code", trimmedCode)
    .maybeSingle();

  if (!league) {
    return jsonError(404, "League not found");
  }

  const alreadyMember = await isMember(db, league.id, user.id);
  if (alreadyMember) {
    return NextResponse.json({ id: league.id, already: true }, { status: 200 });
  }

  // The database caps (100 members, 25 leagues per player) answer through insertLeagueMember.
  const outcome = await insertLeagueMember(db, league.id, user.id, "member");
  if (outcome !== "ok") {
    const failure = joinFailureStatus(outcome);
    return jsonError(failure.status, failure.error);
  }

  await recordInviter(db, user.id, league.admin_id);

  return NextResponse.json({ id: league.id }, { status: 200 });
}
