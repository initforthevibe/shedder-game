import type { GameEvent } from "@/engine/types";
import type { LegalActions } from "@/engine/legal";
import type { GameView, SpectatorView } from "@/engine";
import type { PlayerInfo } from "./playerInfo";

/** The spectator view the server sends (`spectatorViewFor`, slice A): the engine's own types. */
export type RailView = SpectatorView;

/** The body of `GET /api/games/[id]/rail` and of a push on `room:<room>:rail` (event `view`). */
export interface RailPayload {
  gameId: string;
  /** Names the topic to subscribe to. A fetch carries it; a push does not. */
  roomId?: string;
  version: number;
  view: RailView;
  /** The events that led to this view (a push); a plain GET answers `[]`. */
  events: GameEvent[];
  serverNow: number;
  /** How many members are watching right now. Absent on a push. */
  watchers?: number;
  /**
   * The seated players in seat order (name and shown picture only). A fetch carries them, a push
   * never does. Absent when the server could not load them: the page's own list is the fallback.
   */
  players?: RailSeatPlayer[];
}

/** One seated player as the rail fetch names them. */
export interface RailSeatPlayer {
  profileId: string;
  name: string;
  avatar: string;
}

/** What a spectator is allowed to do: nothing. The table reads this where a player's legal moves go. */
export const RAIL_LEGAL: LegalActions = {
  playableCardIds: [],
  canPickUp: false,
  canBlindFlip: false,
  canSwap: false,
  canLockSwap: false,
  nominationTargets: [],
  counterJokerCardIds: [],
  canSlap: false,
  stealCardIds: [],
  counterEightCardIds: [],
  allowAnyCard: false,
  canStupidTax: false,
  canBlockJoker: false, canExtraDraw: false,
};

/**
 * The `GameView` the table draws for a spectator: `youSeat` null and every hand null. The seats are
 * rebuilt field by field, so even a server that sent a `hand` by mistake could not reach the screen.
 */
export function railToGameView(view: RailView): GameView {
  return {
    ...view,
    youSeat: null,
    myPowerUps: null,
    seats: view.seats.map((s) => ({
      playerId: s.playerId,
      handCount: s.handCount,
      hand: null,
      faceUp: s.faceUp,
      holeCount: s.holeCount,
      lockedSwap: s.lockedSwap,
      out: s.out,
    })),
  };
}

function parseRailPlayers(raw: unknown): RailSeatPlayer[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: RailSeatPlayer[] = [];
  for (const p of raw) {
    if (isObj(p) && typeof p.profileId === "string" && typeof p.name === "string" && typeof p.avatar === "string") {
      list.push({ profileId: p.profileId, name: p.name, avatar: p.avatar });
    }
  }
  return list.length > 0 ? list : undefined;
}

/**
 * The players the table draws: the fetch's own seat list first (it is complete, also for an outsider
 * whose league members list hides those who keep the league off their profile), then any page-provided
 * player the payload did not name. Without payload players the page list is returned unchanged.
 */
export function mergeRailPlayers(
  payloadPlayers: readonly RailSeatPlayer[] | undefined,
  pagePlayers: readonly PlayerInfo[],
): PlayerInfo[] {
  if (!payloadPlayers || payloadPlayers.length === 0) return [...pagePlayers];
  const named = new Set(payloadPlayers.map((p) => p.profileId));
  return [
    ...payloadPlayers.map((p) => ({ profile_id: p.profileId, display_name: p.name, avatar: p.avatar })),
    ...pagePlayers.filter((p) => !named.has(p.profile_id)),
  ];
}

export type ParsedRail =
  | { kind: "ok"; payload: RailPayload }
  | { kind: "ended" }
  | { kind: "invalid" };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Checks the shape of a rail body (a fetch or a push) before the table sees it. Never throws. */
export function parseRailBody(raw: unknown): ParsedRail {
  if (!isObj(raw)) return { kind: "invalid" };
  if (raw.ended === true) return { kind: "ended" };
  const { gameId, version, view, serverNow } = raw;
  if (typeof gameId !== "string" || typeof version !== "number" || typeof serverNow !== "number") return { kind: "invalid" };
  if (!isObj(view) || !Array.isArray(view.seats) || view.seats.length === 0) return { kind: "invalid" };
  if (typeof view.version !== "number" || typeof view.phase !== "string" || !Array.isArray(view.pile)) return { kind: "invalid" };
  if (!view.seats.every((s) => isObj(s) && typeof s.playerId === "string" && typeof s.handCount === "number")) {
    return { kind: "invalid" };
  }
  return {
    kind: "ok",
    payload: {
      gameId,
      roomId: typeof raw.roomId === "string" ? raw.roomId : undefined,
      version,
      view: view as unknown as RailView,
      events: Array.isArray(raw.events) ? (raw.events as GameEvent[]) : [],
      serverNow,
      watchers: typeof raw.watchers === "number" ? raw.watchers : undefined,
      players: parseRailPlayers(raw.players),
    },
  };
}
