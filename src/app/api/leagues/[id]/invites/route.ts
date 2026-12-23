import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/follows/rules";
import { invitePlayer } from "@/lib/leagues/invitesLoad";
import { INVITES_PER_HOUR } from "@/lib/leagues/limits";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Invite a player to a league (DEV-585, DEV-586). Body `{ inviteeId }`. Any member may invite any
 * player; everything not allowed (not a member, unknown or unnamed player, already a member, already
 * invited, declined within 7 days, the player holds 20 pending invitations) is the same 404. A full
 * league or too many pending invites is 409. DEV-587: idempotent. A live pending invite for this
 * league and player (whatever its source) answers 201 like a fresh one and is not changed, so the
 * answer cannot show that an email invite exists. At most 2 pending invitations per inviter and
 * player; invites from friends do not count toward the player's cap of 20.
 */
export async function POST(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }
  const inviteeId = body && typeof body === "object" ? (body as Record<string, unknown>).inviteeId : undefined;
  if (!isUuid(inviteeId) || inviteeId === user.id) return jsonError(404, "not found");

  if (!(await rateLimit(`league-invite:${user.id}`, INVITES_PER_HOUR, 3600))) return jsonError(429, "slow down");

  const result = await invitePlayer(createServiceClient(), id, user.id, inviteeId);
  if (result.status === "ok") {
    return NextResponse.json({ inviteId: result.inviteId }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  }
  if (result.status === "notFound") return jsonError(404, "not found");
  if (result.status === "full") return jsonError(409, "league is full");
  if (result.status === "pendingCap") return jsonError(409, "too many pending invites");
  return jsonError(500, "could not invite");
}
