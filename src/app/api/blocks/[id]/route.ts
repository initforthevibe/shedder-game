import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { unblockPlayer } from "@/lib/moderation/load";
import { isUuid } from "@/lib/moderation/rules";

type Ctx = { params: Promise<{ id: string }> };

/** Unblock a player (the id is the blocked player's profile id). 204, idempotent. */
export async function DELETE(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(400, "bad request");
  if (!(await rateLimit(`block:${user.id}`, 30, 600))) return jsonError(429, "slow down");

  const ok = await unblockPlayer(createServiceClient(), user.id, id);
  if (!ok) return jsonError(500, "could not unblock");
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
}
