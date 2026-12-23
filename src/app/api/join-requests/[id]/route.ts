import { NextResponse } from "next/server";
import { createServiceClient, jsonError, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/realtime/topics";
import { withdrawRequest } from "@/lib/leagues/requestsLoad";

/**
 * Withdraw your own pending request. Always 200 (an unknown id, someone else's request and one that
 * is not pending answer the same), so the route says nothing about any request but your own.
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (isUuid(id)) await withdrawRequest(createServiceClient(), id, user.id);
  return NextResponse.json({ ok: true });
}
