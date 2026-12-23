import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/follows/rules";
import { withdrawInvite } from "@/lib/leagues/invitesLoad";

type Ctx = { params: Promise<{ id: string; inviteId: string }> };

/**
 * Withdraw an invitation by MARK id (DEV-587, round 4): the id a by-id invite returned. A member drops
 * their own mark (and the invite row when it is a pending visible one of theirs); the league admin may
 * withdraw by any mark of the league. Anything else is 404.
 */
export async function DELETE(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id, inviteId } = await params;
  if (!isUuid(id) || !isUuid(inviteId)) return jsonError(404, "not found");
  if (!(await rateLimit(`league-invite-withdraw:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const result = await withdrawInvite(createServiceClient(), id, user.id, inviteId);
  if (result === "notFound") return jsonError(404, "not found");
  if (result === "error") return jsonError(500, "could not withdraw");
  return NextResponse.json({ withdrawn: true }, { headers: { "Cache-Control": "private, no-store" } });
}
