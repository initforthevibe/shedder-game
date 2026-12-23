import { NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { railViewBody } from "@/lib/game/railViews";
import { clientAddress } from "@/lib/clientAddress";
import { RAIL_VIEW_PER_MINUTE } from "@/lib/rail/limits";
import { leaveRail, loadLivePlayers, loadRailGame, openRail } from "@/lib/rail/data";
import { respondToOpenResult } from "@/lib/rail/respond";

const NO_STORE = { "Cache-Control": "private, no-store" };

type Ctx = { params: Promise<{ id: string }> };

/**
 * The league rail of one game (spec 2.3, 2.8): the spectator view, the same body for the first
 * load, a reconnect, the 15 s poll and any failed push (`events` is empty on a fetch). Opening it
 * also registers the caller as a viewer.
 *
 * 200 { gameId, roomId, version, view, events, serverNow, watchers, players? } | 200 { ended: true } | 401 | 409
 * `rail_full` / `rail_busy` (only ever reached by a league member who passed the access check) |
 * 429 | 404 for EVERYTHING else, with one identical body: unknown game, a room that is not a league
 * room, the rail switched off, a non-member, a stranger seated at the table, a seated player (they
 * use /view), a game not being played. Never read from the player's own hand: the body comes from
 * `spectatorViewFor` only.
 */
export async function GET(request: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: gameId } = await params;
  if (!(await rateLimit(`rail-view:${user.id}`, RAIL_VIEW_PER_MINUTE, 60))) return jsonError(429, "slow down");

  const db = createServiceClient();
  const result = await openRail(db, user.id, gameId, {
    withState: true,
    address: clientAddress(request.headers),
    check: rateLimit,
  });
  if (result.kind === "ok") {
    if (!result.game.state) return jsonError(500, "could not load");
    // `roomId` names the topic `room:<roomId>:rail` the client subscribes to. Only a member who passed
    // the access check gets here, so it is no leak; it is never in the live list, analytics or logs.
    // `players` (seat order: profile id, name, shown picture, nothing else) is loaded only here, after
    // the access check, so an outsider sees the names of seats whose owners hide the league on their
    // profile. Never in the push broadcast and never in the `ended` answer. A failed load leaves it out
    // (the page's own list is the fallback).
    const live = await loadLivePlayers(db, [result.game.room_id]);
    const players = live?.get(result.game.room_id);
    const body = {
      ...railViewBody(result.game.id, result.game.state, [], Date.now()),
      roomId: result.game.room_id,
      watchers: result.watchers,
      ...(players && players.length > 0 ? { players } : {}),
    };
    return NextResponse.json(body, { headers: NO_STORE });
  }
  return respondToOpenResult(result);
}

/** Leave the rail: removes the caller's own viewer row. 204 whatever the state (nothing to learn). */
export async function DELETE(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id: gameId } = await params;
  if (!(await rateLimit(`rail-view:${user.id}`, RAIL_VIEW_PER_MINUTE, 60))) return jsonError(429, "slow down");

  const db = createServiceClient();
  const game = await loadRailGame(db, gameId, false);
  if (game) await leaveRail(db, game.id, user.id);
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}
