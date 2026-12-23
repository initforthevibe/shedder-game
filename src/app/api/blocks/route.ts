import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { blockPlayer, listBlocks } from "@/lib/moderation/load";
import { isUuid } from "@/lib/moderation/rules";

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The signed-in player's OWN block list (DEV-592) with names and pictures. There is no id
 * parameter: nobody can ask for another player's list.
 */
export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`block-list:${user.id}`, 60, 60))) return jsonError(429, "slow down");
  const blocked = await listBlocks(createServiceClient(), user.id);
  if (!blocked) return jsonError(500, "could not load");
  return NextResponse.json({ blocked }, { headers: NO_STORE });
}

/**
 * Block a player. 204 whether or not the id is a real, visible player (yourself, an unknown id and a
 * stranger write nothing and answer the same), so the route is no existence oracle. 409 only when
 * the caller's own list is full. Never tells the blocked player anything.
 */
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "bad request");
  }
  const profileId = body && typeof body === "object" ? (body as Record<string, unknown>).profileId : undefined;
  if (!isUuid(profileId)) return jsonError(400, "bad request");
  if (!(await rateLimit(`block:${user.id}`, 30, 600))) return jsonError(429, "slow down");

  const result = await blockPlayer(createServiceClient(), user.id, profileId);
  if (result === "limit") return jsonError(409, "limit");
  if (result === "error") return jsonError(500, "could not block");
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}
