import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { clientAddress } from "@/lib/clientAddress";
import { RAIL_HEARTBEAT_PER_MINUTE } from "@/lib/rail/limits";
import { openRail } from "@/lib/rail/data";
import { respondToOpenResult } from "@/lib/rail/respond";

/**
 * "Still watching" (every 20 s while the tab is visible). Re-checks the same access rule as the
 * rail itself, so a viewer who lost their league membership (or whose room turned out to be
 * unrailable) gets the uniform 404 and the client leaves; refreshes the viewer's place.
 *
 * 200 { watchers } | 200 { ended: true } | 401 | 403 cross-site | 404 (uniform) | 409 `rail_full` /
 * `rail_busy` | 429.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: gameId } = await params;
  if (!(await rateLimit(`rail-beat:${user.id}`, RAIL_HEARTBEAT_PER_MINUTE, 60))) return jsonError(429, "slow down");

  const result = await openRail(createServiceClient(), user.id, gameId, {
    withState: false,
    address: clientAddress(request.headers),
    check: rateLimit,
  });
  if (result.kind === "ok") {
    return NextResponse.json({ watchers: result.watchers }, { headers: { "Cache-Control": "private, no-store" } });
  }
  return respondToOpenResult(result);
}
