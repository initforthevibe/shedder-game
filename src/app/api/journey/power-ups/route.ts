import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { loadSpent, pushSpent } from "@/lib/journey/powerUpsData";
import { parseSpentBody } from "@/lib/journey/powerUps";

/**
 * The signed-in player's OWN spent journey power-ups (DEV-1165). No id parameter: nobody can read
 * another player's. What was earned is never stored; it comes from the stored progress.
 *
 * GET  -> { spent: { blockers, draws, startJokers } } (zeros when the account has none)
 * POST { spent: { blockers, draws, startJokers } } exactly (anything else is a 422) -> the same shape:
 *      the account's counts after the larger count per kind, capped at what the stored progress earned.
 *      If the progress cannot be loaded nothing is written (a 500), never a cap against empty progress.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`journey-power-ups-pull:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const spent = await loadSpent(createServiceClient(), user.id);
  if (!spent) return jsonError(500, "could not load");
  return NextResponse.json({ spent }, { headers: HEADERS });
}

export async function POST(request: Request) {
  // Cookie-authenticated and writing: refuse cross-site requests first, signed in or not.
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  if (!(await rateLimit(`journey-power-ups-push:${user.id}`, 30, 600))) return jsonError(429, "slow down");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const sent = parseSpentBody(body);
  if (!sent) return jsonError(422, "bad request");

  const spent = await pushSpent(createServiceClient(), user.id, sent);
  if (!spent) return jsonError(500, "could not save");
  return NextResponse.json({ spent }, { headers: HEADERS });
}
