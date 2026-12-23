import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { clientAddress } from "@/lib/clientAddress";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { allWithinLimits, joinByCodeLimits } from "@/lib/game/joinLimits";
import { seatPlayer, type SeatFailure } from "@/lib/game/seatPlayer";

// Response text for the join-by-code form. The client never shows it: `joinByCodeErrorMessage`
// (playErrors.ts) maps the status and reads this text only to tell "room is full" from "room is
// not in lobby" on a 409, so those two strings must stay as they are.
const FAILURES: Record<SeatFailure, [number, string]> = {
  room_not_found: [404, "room not found"],
  not_in_lobby: [409, "room is not in lobby"],
  room_full: [409, "room is full"],
  players_failed: [500, "failed to fetch players"],
  join_failed: [500, "failed to join room"],
};

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  // The six-character code is the only secret: limit guesses per player and per address.
  const limits = joinByCodeLimits(user.id, clientAddress(request.headers));
  if (!(await allWithinLimits(limits, rateLimit))) return jsonError(429, "too many attempts");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }

  const { code } = body as Record<string, unknown>;
  if (typeof code !== "string" || !code.trim()) {
    return jsonError(422, "code is required");
  }

  const result = await seatPlayer(createServiceClient(), { code: code.trim().toUpperCase() }, user.id);
  if (!result.ok) return jsonError(...FAILURES[result.reason]);

  return NextResponse.json({ id: result.roomId });
}
