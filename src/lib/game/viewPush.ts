// Client-side decisions for the per-player view broadcast (DEV-557 step 4). Pure: no React, no
// Supabase. `useGame` applies what these say. Spec: docs/superpowers/specs/2026-11-17-view-in-broadcast-design.md

import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";

/** How long a `live` push channel is given to deliver the view after an `update` arrived. */
export const PUSH_WAIT_MS = 1200;

export interface PushedView {
  gameId: string;
  version: number;
  view: GameView;
  seat: number | null;
  legal: LegalActions;
  serverNow: number;
}

export type PushedViewCheck =
  | { kind: "ok"; data: PushedView }
  /** A well-formed view of another game in this room (a late message of the previous round): drop it quietly. */
  | { kind: "other-game" }
  /** Anything else: not trusted, the caller refetches. */
  | { kind: "invalid"; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/**
 * Checks a received `view` message before it may replace the shown view. It must be a complete
 * payload, for this game, addressed to this player (`view.youSeat` and the seat's player id), and
 * it must not carry anyone else's hand: a view for me has `hand: null` on every other seat. A
 * payload that fails any check is `invalid` and the caller falls back to GET /view, which is the
 * authority.
 */
export function checkPushedView(raw: unknown, expect: { gameId: string; profileId: string }): PushedViewCheck {
  if (!isObject(raw)) return { kind: "invalid", reason: "not an object" };
  const { gameId, version, view, seat, legal, serverNow } = raw;
  if (typeof gameId !== "string") return { kind: "invalid", reason: "no game id" };
  if (gameId !== expect.gameId) return { kind: "other-game" };
  if (typeof version !== "number" || !Number.isInteger(version)) return { kind: "invalid", reason: "no version" };
  if (typeof serverNow !== "number" || !Number.isFinite(serverNow)) return { kind: "invalid", reason: "no serverNow" };
  if (!isObject(legal)) return { kind: "invalid", reason: "no legal actions" };
  if (!isObject(view) || !Array.isArray(view.seats)) return { kind: "invalid", reason: "no view" };
  if (view.version !== version) return { kind: "invalid", reason: "version mismatch" };
  if (typeof seat !== "number" || !Number.isInteger(seat) || seat < 0 || seat >= view.seats.length) {
    return { kind: "invalid", reason: "not a seated view" };
  }
  if (view.youSeat !== seat) return { kind: "invalid", reason: "youSeat mismatch" };
  const seats = view.seats as { playerId?: unknown; hand?: unknown }[];
  if (!isObject(seats[seat]) || seats[seat].playerId !== expect.profileId) {
    return { kind: "invalid", reason: "not my seat" };
  }
  if (seats.some((s, i) => i !== seat && (!isObject(s) || s.hand !== null))) {
    return { kind: "invalid", reason: "carries another hand" };
  }
  return {
    kind: "ok",
    data: { gameId, version, view: view as unknown as GameView, seat, legal: legal as unknown as LegalActions, serverNow },
  };
}

/** A pushed view is applied only when strictly newer than the one shown (the echo of our own move is not). */
export function isNewerPush(shownVersion: number | null, incomingVersion: number): boolean {
  return shownVersion === null || incomingVersion > shownVersion;
}

export type UpdatePlan =
  /** Nothing to do: the shown view is already at least this new. */
  | "ignore"
  /** Fetch GET /view now (the old behaviour). */
  | "refetch"
  /** The view is on its way over the private topic: wait `PUSH_WAIT_MS`, then fetch if it never came. */
  | "await-view";

/**
 * What to do when the room's `update` broadcast arrives. `pushLive` is true only while the
 * per-player channel is SUBSCRIBED and has not failed; otherwise every update refetches, exactly
 * as before this feature.
 */
export function planUpdate(input: {
  updateVersion: number | undefined;
  shownVersion: number | null;
  pushLive: boolean;
}): UpdatePlan {
  const { updateVersion: v, shownVersion, pushLive } = input;
  if (v !== undefined && shownVersion !== null && v <= shownVersion) return "ignore";
  if (pushLive && v !== undefined) return "await-view";
  return "refetch";
}

/** Subscribe statuses after which pushes cannot be relied on. */
export function isPushFailure(status: string): boolean {
  return status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED";
}

/**
 * The acting player's own view out of the `/action` response (`{ version, view: PlayerViewBody }`),
 * checked exactly like a pushed view. Anything missing or unexpected is `invalid` and the caller
 * fetches GET /view, which stays the authority.
 */
export function ownViewFromAction(
  response: unknown, expect: { gameId: string; profileId: string | null | undefined },
): PushedViewCheck {
  if (!isObject(response) || !isObject(response.view) || typeof response.version !== "number") {
    return { kind: "invalid", reason: "no view in the response" };
  }
  if (!expect.profileId) return { kind: "invalid", reason: "no profile" };
  return checkPushedView(
    { ...response.view, gameId: expect.gameId, version: response.version },
    { gameId: expect.gameId, profileId: expect.profileId },
  );
}
