import { spectatorViewFor } from "@/engine";
import type { GameEvent, GameState, SpectatorView } from "@/engine";
import { railTopic } from "@/lib/realtime/topics";
import type { BroadcastMessage } from "./playerViews"; // type only: playerViews imports this file

/** Same bound as `MAX_VIEW_PAYLOAD_BYTES` in playerViews.ts (a test keeps them equal). */
export const MAX_RAIL_PAYLOAD_BYTES = 100_000;

/**
 * What the league rail is told: the body of GET /api/games/[id]/rail and the payload of the `view`
 * broadcast on `room:<room>:rail`. The same for EVERY spectator. There is deliberately no `legal`
 * (a spectator has no moves), no `seat` and no `youSeat`: nothing about a particular player.
 * `events` is the batch of the move that produced this view (empty on a fetch).
 */
export interface RailBody {
  gameId: string;
  version: number;
  view: SpectatorView;
  events: GameEvent[];
  serverNow: number;
}

/** The facts about a game's room that decide whether the rail is fed. */
export interface RailRoomInfo {
  league_id: string | null;
  rail_enabled: boolean | null;
}

/**
 * The embedded `rooms(league_id, rail_enabled)` of a `games` select. games.room_id is a plain
 * many-to-one foreign key, so PostgREST returns one object; an array is tolerated (first element)
 * so a schema change cannot silently switch the rail off for good or throw inside the move loop.
 */
export function railRoomOf(embedded: RailRoomInfo | RailRoomInfo[] | null | undefined): RailRoomInfo | null {
  if (Array.isArray(embedded)) return embedded[0] ?? null;
  return embedded ?? null;
}

/**
 * The one place a spectator body is built: the rail route and the broadcast both call it, so a
 * pushed view equals a fetched one (apart from `events`). Built from `spectatorViewFor`, an explicit
 * field list: hands, hole cards, the draw pile, burned cards and the seed are never read.
 */
export function railViewBody(gameId: string, state: GameState, events: GameEvent[], now: number): RailBody {
  return { gameId, version: state.version, view: spectatorViewFor(state), events, serverNow: now };
}

/**
 * True when a move of this room is also pushed to the rail: a league room whose host left the rail
 * on. (Who may RECEIVE it is decided by the realtime policy of migration 0035, not here; this only
 * avoids publishing to a topic nobody may read.) `rail_enabled` null (an old row read before the
 * migration) counts as off.
 */
export function railIsFed(room: RailRoomInfo | null | undefined): boolean {
  return !!room && typeof room.league_id === "string" && room.league_id !== "" && room.rail_enabled === true;
}

/**
 * The rail message of one won move: ZERO messages when the room is not a league room or the host
 * turned the rail off, else exactly ONE message on the private topic `room:<room>:rail`, identical
 * for every spectator. A message over `MAX_RAIL_PAYLOAD_BYTES` is left out (clients refetch).
 */
export function buildRailMessages(
  roomId: string, gameId: string, state: GameState, events: GameEvent[], now: number,
  room: RailRoomInfo | null | undefined,
): BroadcastMessage[] {
  if (!railIsFed(room)) return [];
  const topic = railTopic(roomId);
  if (!topic) return [];
  const payload = railViewBody(gameId, state, events, now);
  if (JSON.stringify(payload).length > MAX_RAIL_PAYLOAD_BYTES) return [];
  return [{ topic, event: "view", payload, private: true }];
}
