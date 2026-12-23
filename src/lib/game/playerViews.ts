import { personalView } from "./privateTricks";
import { viewFor, legalActions } from "@/engine";
import type { GameEvent, GameState, GameView, LegalActions } from "@/engine";
import { playerViewTopic } from "@/lib/realtime/topics";
import { buildRailMessages, type RailRoomInfo } from "./railViews";

/** What one player is told about the game: exactly the body of GET /api/games/[id]/view. */
export interface PlayerViewBody {
  view: GameView;
  seat: number | null;
  legal: LegalActions;
  serverNow: number;
}

/** The `view` broadcast payload: the same body plus which game and version it belongs to. */
export interface PlayerViewPayload extends PlayerViewBody {
  gameId: string;
  version: number;
}

export interface BroadcastMessage {
  topic: string;
  event: string;
  payload: unknown;
  private: true;
}

/**
 * Upper bound for one view message. Supabase Realtime limits a broadcast payload (the default is
 * far above this; a real view is a few KB). A message over the bound is not sent and that player
 * falls back to the refetch, so one oversized view can never block the others or the update.
 */
export const MAX_VIEW_PAYLOAD_BYTES = 100_000;

/**
 * The one place a player's view is built: the /view route and the per-player broadcast both call
 * it, so a pushed view is identical to a fetched one (redaction by `viewFor`, `legalActions`
 * for the same player, the same `serverNow`).
 */
export function playerViewBody(state: GameState, profileId: string, now: number): PlayerViewBody {
  const seat = state.seats.findIndex((s) => s.playerId === profileId);
  return {
    view: personalView(state, seat, viewFor(state, profileId)),
    seat: seat >= 0 ? seat : null,
    legal: legalActions(state, profileId),
    serverNow: now,
  };
}

/**
 * Everything one won move broadcasts, to be sent in ONE HTTP call: first the small public-room
 * `update` (version + events + finished, never a view), then one private `view` per seated player.
 */
export function buildMoveMessages(
  roomId: string, gameId: string, state: GameState, events: GameEvent[], now: number,
  room?: RailRoomInfo | null,
): { topic: string; event: string; payload: unknown }[] {
  return [
    {
      topic: `room:${roomId}`,
      event: "update",
      payload: { gameId, version: state.version, events, finished: state.phase === "finished" },
    },
    ...buildPlayerViewMessages(roomId, gameId, state, now),
    // League rail: ONE more message, the same for every spectator, only for a league room whose
    // host left the rail on (none otherwise). Never the player topics, never a per-player body.
    ...buildRailMessages(roomId, gameId, state, events, now, room),
  ];
}

/**
 * One `view` message per SEATED player, each addressed to that player's private topic and
 * containing only that player's view (`viewFor(state, thatPlayer)`: every other hand is null).
 * N seats give N messages, so one HTTP call carries them all. A message that would exceed
 * `MAX_VIEW_PAYLOAD_BYTES` is left out. Spectators and non-seated users get nothing.
 */
export function buildPlayerViewMessages(
  roomId: string, gameId: string, state: GameState, now: number,
): BroadcastMessage[] {
  const messages: BroadcastMessage[] = [];
  for (const seat of state.seats) {
    const topic = playerViewTopic(roomId, seat.playerId);
    if (!topic) continue; // never address a topic built from a malformed id
    const payload: PlayerViewPayload = {
      gameId,
      version: state.version,
      ...playerViewBody(state, seat.playerId, now),
    };
    if (JSON.stringify(payload).length > MAX_VIEW_PAYLOAD_BYTES) continue;
    messages.push({ topic, event: "view", payload, private: true });
  }
  return messages;
}
