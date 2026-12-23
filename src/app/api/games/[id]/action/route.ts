import { NextResponse } from "next/server";
import { requireUserId, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { runAction } from "@/lib/game/moveLoop";
import { playerViewBody } from "@/lib/game/playerViews";
import { createServerTimer } from "@/lib/game/serverTiming";
import { validateClientAction } from "@/lib/game/clientAction";
import type { Action, GameState } from "@/engine";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const timer = createServerTimer();
  const user = await requireUserId();
  if (!user) return jsonError(401, "unauthorized");

  // Generous cap for fast play + out-of-turn interrupts: 40 actions / 10s per user.
  if (!(await rateLimit(`action:${user.id}`, 40, 10))) {
    return jsonError(429, "too many actions — slow down");
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }

  // Validate action type and shape BEFORE touching the engine
  const clientAction = validateClientAction(body);
  if (!clientAction) {
    return jsonError(422, "unknown or malformed action type");
  }

  const { id: gameId } = await params;
  const db = createServiceClient();

  const result = await runAction(db, gameId, (state: GameState) => {
    // Inject server-side seat and at
    const seat = state.seats.findIndex((s) => s.playerId === user.id);
    if (seat < 0) return { error: "you are not in this game", status: 403 };

    const at = Date.now();
    // Build the full engine action with server-injected seat/at
    switch (clientAction.type) {
      case "equip":
      case "trick":
        return { ...clientAction, seat, at };
      case "swapCards":
        return { type: "swapCards", seat, at, handCardId: clientAction.handCardId, faceUpCardId: clientAction.faceUpCardId } satisfies Action;
      case "lockSwap":
        return { type: "lockSwap", seat, at } satisfies Action;
      case "playCards":
        return { type: "playCards", seat, at, cardIds: clientAction.cardIds } satisfies Action;
      case "pickUpPile":
        return { type: "pickUpPile", seat, at } satisfies Action;
      case "blindFlip":
        return { type: "blindFlip", seat, at, holeIndex: clientAction.holeIndex } satisfies Action;
      case "nominate":
        return { type: "nominate", seat, at, targetSeat: clientAction.targetSeat } satisfies Action;
      case "counterJoker":
        return { type: "counterJoker", seat, at, cardId: clientAction.cardId } satisfies Action;
      case "extraDraw":
      case "blockJoker":
        if (!state.config.tableTricks) return { error: "Tricks are disabled", status: 422 };
        return { type: clientAction.type, seat, at } satisfies Action;
      case "acceptJoker":
        return { type: "acceptJoker", seat, at } satisfies Action;
      case "slap":
        return { type: "slap", seat, at } satisfies Action;
      case "stealFourKind":
        return { type: "stealFourKind", seat, at, cardIds: clientAction.cardIds } satisfies Action;
      case "counterEight":
        return { type: "counterEight", seat, at, cardIds: clientAction.cardIds } satisfies Action;
      case "stupidTaxSwap":
        return { type: "stupidTaxSwap", seat, at, takeZone: clientAction.takeZone, takeIndex: clientAction.takeIndex, giveZone: clientAction.giveZone, giveIndex: clientAction.giveIndex } satisfies Action;
    }
  }, timer);

  if ("error" in result) {
    return jsonError(result.status, result.error);
  }

  // The events ride along so the acting client can pair them with the view (the broadcast carries
  // the same batch to everyone, the echo is dropped by version). The acting player's own view rides
  // along too, built by the same function as GET /view and the pushed view, so the client does not
  // need a second round trip to see its own move (DEV-557 follow-up; the client falls back to
  // GET /view when it is missing or fails the push checks).
  return NextResponse.json(
    {
      ok: true,
      version: result.state.version,
      events: result.events,
      view: playerViewBody(result.state, user.id, Date.now()),
    },
    { headers: { "Server-Timing": timer.header() } },
  );
}
