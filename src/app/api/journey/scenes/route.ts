import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { loadSeenScenes, saveSeenScenes } from "@/lib/journey/scenesData";
import { parseScenesPush } from "@/lib/journey/scenesSeen";

/**
 * The signed-in player's OWN seen story scenes (DEV-825). No id parameter: nobody can read another
 * player's. Spec: docs/superpowers/specs/2026-11-21-dialogue-scenes-and-aceless-start-design.md.
 *
 * GET  -> { seen: ["prologue", ...] }
 * POST { seen: [...] } (the device's whole set) -> the same shape, the account's set after the union.
 *      Ids that are not a known scene are dropped; a body of the wrong shape is a 400. Nothing in an
 *      answer depends on anyone else.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!(await rateLimit(`journey-scenes-pull:${user.id}`, 60, 600))) return jsonError(429, "slow down");

  const seen = await loadSeenScenes(createServiceClient(), user.id);
  if (!seen) return jsonError(500, "could not load");
  return NextResponse.json({ seen }, { headers: HEADERS });
}

export async function POST(request: Request) {
  // Cookie-authenticated and writing: refuse cross-site requests first, signed in or not.
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  if (!(await rateLimit(`journey-scenes-push:${user.id}`, 30, 600))) return jsonError(429, "slow down");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const pushed = parseScenesPush(body);
  if (!pushed) return jsonError(400, "bad request");

  const db = createServiceClient();
  if (!(await saveSeenScenes(db, user.id, pushed))) return jsonError(500, "could not save");
  const seen = await loadSeenScenes(db, user.id);
  if (!seen) return jsonError(500, "could not load");
  return NextResponse.json({ seen }, { headers: HEADERS });
}
