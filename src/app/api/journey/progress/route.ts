import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { loadJourneyProgress, pushJourneyProgress, toWire } from "@/lib/journey/progressData";
import { parsePush } from "@/lib/journey/serverRules";

/**
 * The signed-in player's OWN journey progress (DEV-595). There is no id parameter: nobody can read
 * another player's progress. Spec: docs/superpowers/specs/2026-11-19-journey-sync-and-unlocks-design.md.
 *
 * GET  -> { progress: { "<level>": <best star> } }
 * POST { progress: { "<level>": <star> } } (the whole local map) -> the same shape, after the server's
 *      sanity rules (serverRules.ts). What the rules refuse is skipped silently: the answer is always
 *      the stored, merged progress, never an error that would reveal a rule. Only a body that is not
 *      the right shape is a 400.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`journey-pull:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const progress = await loadJourneyProgress(createServiceClient(), user.id);
  if (!progress) return jsonError(500, "could not load");
  return NextResponse.json({ progress: toWire(progress) }, { headers: HEADERS });
}

export async function POST(request: Request) {
  // Cookie-authenticated and writing: refuse cross-site requests first, signed in or not.
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  if (!(await rateLimit(`journey-push:${user.id}`, 30, 600))) return jsonError(429, "slow down");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const pushed = parsePush(body);
  if (!pushed) return jsonError(400, "bad request");

  const progress = await pushJourneyProgress(createServiceClient(), user.id, pushed);
  if (!progress) return jsonError(500, "could not save");
  return NextResponse.json({ progress: toWire(progress) }, { headers: HEADERS });
}
