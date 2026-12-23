import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { parseActivityBody } from "@/lib/activity/mode";

/**
 * One finished practice or journey game of the signed-in player (DEV-677): adds 1 to today's
 * counter for that mode. The body is exactly `{ mode }`; nothing about the game is sent or kept.
 * Spec: docs/superpowers/specs/2026-11-20-play-activity-counter-design.md
 */
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  // A real player cannot finish more than a handful of games an hour.
  if (!(await rateLimit(`activity:${user.id}`, 60, 3600))) return jsonError(429, "slow down");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const parsed = parseActivityBody(body);
  if (!parsed) return jsonError(400, "bad request");

  const { error } = await createServiceClient().rpc("bump_play_activity", { p_profile: user.id, p_mode: parsed.mode });
  if (error) {
    console.error("bump_play_activity failed", error.message);
    return jsonError(500, "could not save");
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
