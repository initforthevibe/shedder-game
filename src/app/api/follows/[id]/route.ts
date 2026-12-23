import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { followPlayer, unfollowPlayer } from "@/lib/follows/load";
import { isUuid } from "@/lib/follows/rules";

const NO_STORE = { "Cache-Control": "private, no-store" };
/** Follow and unfollow share one budget: 60 per 10 minutes per player. */
const LIMIT = 60;
const WINDOW_SECONDS = 600;

type Ctx = { params: Promise<{ id: string }> };

/**
 * Follow a player (DEV-580). Allowed only for a player you have played with (a shared finished game
 * or a room you are both seated in); anything else, including an unknown or removed account, is the
 * same 404. Idempotent; at most 500 following.
 */
export async function POST(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id) || id === user.id) return jsonError(404, "not found");
  if (!(await rateLimit(`follow:${user.id}`, LIMIT, WINDOW_SECONDS))) return jsonError(429, "slow down");

  const result = await followPlayer(createServiceClient(), user.id, id);
  if (result === "notFound") return jsonError(404, "not found");
  if (result === "limit") return jsonError(409, "limit");
  if (result === "error") return jsonError(500, "could not follow");
  return NextResponse.json({ following: true }, { headers: NO_STORE });
}

/** Unfollow a player. Idempotent, and always allowed. */
export async function DELETE(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");
  if (!(await rateLimit(`follow:${user.id}`, LIMIT, WINDOW_SECONDS))) return jsonError(429, "slow down");

  const ok = await unfollowPlayer(createServiceClient(), user.id, id);
  if (!ok) return jsonError(500, "could not unfollow");
  return NextResponse.json({ following: false }, { headers: NO_STORE });
}
