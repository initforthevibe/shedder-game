import { applyTableAction, type TableAction as Action } from "./privateTricks";
import { isViolation } from "@/engine";
import type { GameEvent, GameState } from "@/engine";
import type { SupabaseClient } from "@supabase/supabase-js";
import { broadcastMany } from "@/lib/game/api";
import { buildMoveMessages } from "@/lib/game/playerViews";
import { railRoomOf, type RailRoomInfo } from "@/lib/game/railViews";
import type { ServerTimer } from "@/lib/game/serverTiming";
import { buildMoveArgs } from "@/lib/game/moveArgs";
import { finishAfterResponse } from "@/lib/game/afterResponse";

/** Times `fn` as phase `name` when a timer is given; otherwise just runs it. */
function timed<T>(timer: ServerTimer | undefined, name: string, fn: () => Promise<T>): Promise<T> {
  return timer ? timer.time(name, fn) : fn();
}

export interface GameRow {
  id: string;
  room_id: string;
  state: GameState;
  version: number;
  status: string;
  /**
   * `rooms(league_id, rail_enabled)`, embedded in the same select (games.room_id is a to-one
   * foreign key to rooms, so no extra round trip): tells the broadcast whether the league rail is fed.
   */
  rooms?: RailRoomInfo | RailRoomInfo[] | null;
}

const MAX_RETRIES = 3;

/**
 * Load → settle expired deadlines → apply → CAS persist → broadcast.
 * `buildAction` runs against the FRESH state each retry so seat lookups stay valid.
 * Returns the new state + events, or {error, status}.
 */
export async function runAction(
  db: SupabaseClient,
  gameId: string,
  buildAction: (state: GameState) => Action | { error: string; status: number },
  timer?: ServerTimer,
): Promise<{ state: GameState; events: GameEvent[] } | { error: string; status: number }> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const { data: row, error: loadErr } = await timed(timer, "load", async () =>
      db.from("games").select("id, room_id, state, version, status, rooms(league_id, rail_enabled)").eq("id", gameId).single<GameRow>());
    if (loadErr || !row) return { error: "game not found", status: 404 };
    if (row.status !== "playing") return { error: "game is finished", status: 409 };

    const applyStart = performance.now();
    const now = Date.now();
    let state = row.state;
    const events: GameEvent[] = [];
    const applied: Action[] = [];

    // lazy deadline settling (spec §4.3) — at most a few iterations
    for (let i = 0; i < 5; i++) {
      const settled = applyTableAction(state, { type: "resolveDeadline", at: now });
      if (isViolation(settled)) break;
      // no-op resolves still bump version; only keep ones that changed something real
      if (settled.events.length === 0 && samePhase(state, settled.state)) break;
      state = settled.state;
      events.push(...settled.events);
      applied.push({ type: "resolveDeadline", at: now });
    }

    const action = buildAction(state);
    if ("error" in action) {
      // still persist any deadline settling we did
      if (applied.length > 0) await persist(db, row, state, applied, events, timer);
      return action;
    }
    const result = applyTableAction(state, action);
    timer?.add("apply", performance.now() - applyStart); // settle + build + apply (all synchronous)
    if (isViolation(result)) {
      if (applied.length > 0) await persist(db, row, state, applied, events, timer);
      return { error: result.error, status: 422 };
    }
    // F1 (perf): if the whole request changed nothing — no deadline settled AND
    // this action was a no-op (e.g. a /resolve when nothing has expired) — skip
    // the write + broadcast + version bump entirely. This kills the deadline
    // stampede: without it, N clients POSTing /resolve at the same deadline each
    // persist a no-op version bump and broadcast, fanning out N² view refetches.
    if (isNoOpRequest(action, events.length, result.events.length, state, result.state)) {
      return { state: row.state, events: [] };
    }
    state = result.state;
    events.push(...result.events);
    applied.push(action);

    const persisted = await persist(db, row, state, applied, events, timer);
    if (persisted) return { state, events };
    // CAS lost: someone else moved — retry against fresh state
  }
  return { error: "conflict, try again", status: 409 };
}

/**
 * True when a request changed nothing and may skip the write, the broadcast and the version
 * bump. Only a deadline check (`resolveDeadline`) can be a no-op: a player's own move is always
 * saved, even when it emits no event and keeps the phase. A swap in the swap phase is exactly
 * that, and skipping it threw every live swap away (2026-11-15).
 */
export function isNoOpRequest(
  action: Action, settledEvents: number, actionEvents: number, before: GameState, after: GameState,
): boolean {
  return action.type === "resolveDeadline" && settledEvents === 0 && actionEvents === 0 && samePhase(before, after);
}

function samePhase(a: GameState, b: GameState): boolean {
  return a.phase === b.phase && a.activeSeat === b.activeSeat && a.turnDeadline === b.turnDeadline;
}

async function persist(
  db: SupabaseClient, row: GameRow, state: GameState, applied: Action[], events: GameEvent[],
  timer?: ServerTimer,
): Promise<boolean> {
  const stored = await timed(timer, "persist", () => persistMove(db, row, state, applied));
  if (!stored) return false; // CAS lost: no broadcast
  // The broadcast is started now, so other players are not delayed, but the response does not
  // wait for it (`after()` keeps the function alive until it is sent). The Server-Timing header
  // therefore has no `broadcast` phase any more.
  // ONE HTTP call carries the small room `update` (version + events, no view) and one private
  // `view` message per seated player (DEV-557 step 4).
  await finishAfterResponse(
    broadcastMany(buildMoveMessages(row.room_id, row.id, state, events, Date.now(), railRoomOf(row.rooms))),
  );
  return true;
}

/**
 * The whole write of a move in ONE database round trip (`apply_game_move`, migration 0016): the
 * version-checked update of the game, the action log, and on a finish the results and the room
 * reset, in one transaction. True when the compare-and-swap won; false when someone else moved
 * first (nothing was written) or the call failed (logged; the caller retries like a lost CAS).
 */
export async function persistMove(
  db: Pick<SupabaseClient, "rpc">, row: GameRow, state: GameState, applied: Action[],
): Promise<boolean> {
  const { data, error } = await db.rpc("apply_game_move", buildMoveArgs(row.id, row.version, state, applied));
  if (error) {
    console.error("apply_game_move failed", row.id, error.message);
    return false;
  }
  return data !== null && data !== undefined;
}
