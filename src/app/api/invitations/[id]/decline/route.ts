import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/follows/rules";
import { respondToInvitation } from "@/lib/leagues/invitesLoad";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Decline one of the signed-in player's own league invitations (DEV-585). Idempotent. Another
 * player's invitation or an unknown id is the same 404. The inviter may ask again after 7 days.
 */
export async function POST(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");
  if (!(await rateLimit(`invitation-respond:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const result = await respondToInvitation(createServiceClient(), user.id, id, "decline");
  if (result.status === "ok") {
    return NextResponse.json({ declined: true }, { headers: { "Cache-Control": "private, no-store" } });
  }
  if (result.status === "notFound") return jsonError(404, "not found");
  return jsonError(500, "could not answer");
}
