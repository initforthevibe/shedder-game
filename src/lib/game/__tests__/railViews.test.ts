import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { advancedConfig, applyAction, createGame, isViolation, standardConfig } from "@/engine";
import type { Action, GameEvent, GameState, RuleConfig } from "@/engine";
import { botMove } from "../botMove";
import { MAX_VIEW_PAYLOAD_BYTES, buildMoveMessages, buildPlayerViewMessages } from "../playerViews";
import { MAX_RAIL_PAYLOAD_BYTES, buildRailMessages, railIsFed, railRoomOf, railViewBody } from "../railViews";

const ROOM = "11111111-1111-4111-8111-111111111111";
const GAME = "22222222-2222-4222-8222-222222222222";
const LEAGUE = "33333333-3333-4333-8333-333333333333";
const FED = { league_id: LEAGUE, rail_enabled: true };

function game(seed = "rail", players = 3, advanced = true): GameState {
  const ids = ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "dddddddd-dddd-4ddd-8ddd-dddddddddddd"].slice(0, players);
  return { ...createGame({ seed, playerIds: ids, config: advanced ? advancedConfig(1) : standardConfig(1), now: 1000 }), version: 5 };
}

function hiddenCardIds(s: GameState): string[] {
  const pub = new Set<string>([...s.pile.map((c) => c.id), ...s.seats.flatMap((x) => x.faceUp.map((c) => c.id))]);
  return [...s.seats.flatMap((x) => [...x.hand, ...x.hole]), ...s.drawPile, ...s.burned].map((c) => c.id).filter((id) => !pub.has(id));
}

describe("railIsFed / railRoomOf", () => {
  test("only a league room whose host left the rail on is fed", () => {
    expect(railIsFed(FED)).toBe(true);
    expect(railIsFed({ league_id: null, rail_enabled: true })).toBe(false);
    expect(railIsFed({ league_id: LEAGUE, rail_enabled: false })).toBe(false);
    expect(railIsFed({ league_id: LEAGUE, rail_enabled: null })).toBe(false);
    expect(railIsFed({ league_id: "", rail_enabled: true })).toBe(false);
    expect(railIsFed(null)).toBe(false);
    expect(railIsFed(undefined)).toBe(false);
  });
  test("the embedded rooms of a games select is an object, an array is tolerated", () => {
    expect(railRoomOf(FED)).toEqual(FED);
    expect(railRoomOf([FED])).toEqual(FED);
    expect(railRoomOf([])).toBeNull();
    expect(railRoomOf(null)).toBeNull();
    expect(railRoomOf(undefined)).toBeNull();
  });
  test("moveLoop selects the rooms embed in the SAME games select (no extra round trip)", () => {
    const text = readFileSync(join(process.cwd(), "src/lib/game/moveLoop.ts"), "utf8");
    expect(text).toContain('.select("id, room_id, state, version, status, rooms(league_id, rail_enabled)")');
    expect(text).toContain("railRoomOf(row.rooms)");
  });
});

describe("railViewBody", () => {
  test("has exactly gameId, version, view, events, serverNow: no legal, no seat, no youSeat", () => {
    const body = railViewBody(GAME, game(), [], 7);
    expect(Object.keys(body).sort()).toEqual(["events", "gameId", "serverNow", "version", "view"]);
    expect(body.version).toBe(5);
    expect("youSeat" in body.view).toBe(false);
  });
  test("the size bound equals the player view bound", () => {
    expect(MAX_RAIL_PAYLOAD_BYTES).toBe(MAX_VIEW_PAYLOAD_BYTES);
  });
});

describe("buildRailMessages", () => {
  test("zero messages for a non-league room, a room with the rail off, and an unknown room", () => {
    const s = game();
    expect(buildRailMessages(ROOM, GAME, s, [], 1, { league_id: null, rail_enabled: true })).toEqual([]);
    expect(buildRailMessages(ROOM, GAME, s, [], 1, { league_id: LEAGUE, rail_enabled: false })).toEqual([]);
    expect(buildRailMessages(ROOM, GAME, s, [], 1, null)).toEqual([]);
    expect(buildRailMessages(ROOM, GAME, s, [], 1, undefined)).toEqual([]);
  });

  test("exactly ONE private message on room:<room>:rail, event view, for a fed room", () => {
    const msgs = buildRailMessages(ROOM, GAME, game(), [{ type: "SWAP_LOCKED", seat: 0 }], 9, FED);
    expect(msgs).toHaveLength(1);
    expect(msgs[0].topic).toBe(`room:${ROOM}:rail`);
    expect(msgs[0].event).toBe("view");
    expect(msgs[0].private).toBe(true);
    expect(msgs[0].payload).toEqual(railViewBody(GAME, game(), [{ type: "SWAP_LOCKED", seat: 0 }], 9));
  });

  test("never addresses a player topic, the room topic or the players' chat", () => {
    const [m] = buildRailMessages(ROOM, GAME, game(), [], 1, FED);
    expect(m.topic).not.toContain(":u:");
    expect(m.topic).not.toBe(`room:${ROOM}`);
    expect(m.topic).not.toContain(":chat");
  });

  test("a malformed room id is never turned into a topic", () => {
    expect(buildRailMessages("nope", GAME, game(), [], 1, FED)).toEqual([]);
  });

  test("a message over the size guard is left out (clients refetch)", () => {
    const s = game();
    const card = s.drawPile[0];
    s.pile = Array.from({ length: 4000 }, () => card);
    expect(JSON.stringify(railViewBody(GAME, s, [], 1)).length).toBeGreaterThan(MAX_RAIL_PAYLOAD_BYTES);
    expect(buildRailMessages(ROOM, GAME, s, [], 1, FED)).toEqual([]);
  });

  test("seeds 1..50: no hand, hole, draw-pile or burned card id is anywhere in the rail payload", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s0 = game(`rail-${seed}`, 2 + (seed % 3), seed % 2 === 0);
      const drawPile = [...s0.drawPile];
      const s = { ...s0, pile: drawPile.splice(0, 3), burned: drawPile.splice(0, 2), drawPile, phase: "turn" as const, activeSeat: 0 };
      const [m] = buildRailMessages(ROOM, GAME, s, [], 1, FED);
      const json = JSON.stringify(m);
      const hidden = hiddenCardIds(s);
      expect(hidden.length).toBeGreaterThan(10);
      for (const id of hidden) expect(json, `seed ${seed} card ${id}`).not.toContain(`"${id}"`);
    }
  });
});

describe("buildMoveMessages with the rail", () => {
  test("a fed room adds exactly one message at the end; the others are unchanged", () => {
    const s = game();
    const plain = buildMoveMessages(ROOM, GAME, s, [], 9);
    const fed = buildMoveMessages(ROOM, GAME, s, [], 9, FED);
    expect(plain).toHaveLength(1 + 3);
    expect(fed).toHaveLength(1 + 3 + 1);
    expect(fed.slice(0, 4)).toEqual(plain);
    expect(fed[4].topic).toBe(`room:${ROOM}:rail`);
  });

  test("not fed (no league, rail off, nothing passed): no rail message, the move is exactly as before", () => {
    const s = game();
    const base = buildMoveMessages(ROOM, GAME, s, [], 9);
    expect(buildMoveMessages(ROOM, GAME, s, [], 9, { league_id: null, rail_enabled: true })).toEqual(base);
    expect(buildMoveMessages(ROOM, GAME, s, [], 9, { league_id: LEAGUE, rail_enabled: false })).toEqual(base);
    expect(base.some((m) => m.topic.endsWith(":rail"))).toBe(false);
  });

  test("the players' messages still carry only their own hand, whatever the rail does", () => {
    const s = game();
    const views = buildPlayerViewMessages(ROOM, GAME, s, 9);
    const fed = buildMoveMessages(ROOM, GAME, s, [], 9, FED).filter((m) => m.topic.includes(":u:"));
    expect(fed).toEqual(views);
  });

  test("the rail payload has no `legal`, no `seat` and no youSeat", () => {
    const rail = buildMoveMessages(ROOM, GAME, game(), [], 9, FED).find((m) => m.topic.endsWith(":rail"))!;
    const json = JSON.stringify(rail.payload);
    expect(json).not.toContain('"legal"');
    expect(json).not.toContain('"seat":');
    expect(json).not.toContain('"youSeat"');
    expect(json).not.toContain('"hand"');
  });
});

// ---- events: an allow-list over replayed bot games ------------------------------------------------

const CARD_KEYS = ["id", "rank", "suit"];
const EVENT_KEYS: Record<GameEvent["type"], string[]> = {
  SWAP_LOCKED: ["seat"],
  GAME_STARTED: ["startingSeat"],
  PLAYED: ["blind", "cards", "seat"],
  PILE_BURNED: ["bySeat"],
  PICKED_UP: ["count", "seat"],
  BLIND_FLIP_FAILED: ["card", "seat"],
  PLAYER_OUT: ["position", "seat"],
  GAME_FINISHED: ["results"],
  PLAYERS_SKIPPED: ["count"],
  QUICK_PLAYED: ["rank", "seat"],
  DIRECTION_REVERSED: [],
  NOMINATED: ["bySeat", "targetSeat"],
  JOKER_THROWN: ["bySeat", "targetSeat"],
  JOKER_COUNTERED: ["bySeat"],
  JOKER_EATEN: ["count", "victimSeat"],
  JOKER_BLOCKED: ["seat"],
  EXTRA_DRAWN: ["seat"],
  SLAP_WINDOW_OPENED: ["deadline"],
  SLAP_TAPPED: ["at", "seat"],
  SLAP_PENALTY: ["from", "noCard", "seat"],
  TURN_TIMED_OUT: ["seat"],
  TAX_APPLIED: ["fromPlayerId", "toPlayerId"],
  TAX_FORFEITED: ["playerId"],
  STEAL_WINDOW_OPENED: ["deadline", "need", "rank"],
  STEAL_WINDOW_CLOSED: [],
  TURN_STOLEN: ["rank", "seat"],
  COUNTER_EIGHT_WINDOW_OPENED: ["deadline"],
  COUNTER_EIGHT: ["count", "seat"],
  MISPLAY_EATEN: ["count", "rank", "seat"],
};

function withTimers(c: RuleConfig): RuleConfig {
  return { ...c, timers: { ...c.timers, jokerMs: 6000, nominationMs: 20000, slapMs: 3000, stealMs: 3000 } };
}

/** All seats played by the bot policy; a window nobody can act in runs out. Collects every batch. */
function playBots(seed: string, config: RuleConfig, players: number): { events: GameEvent[][]; states: GameState[]; finished: boolean } {
  const ids = ["p1", "p2", "p3", "p4"].slice(0, players);
  let clock = 1_000_000;
  let s = createGame({ seed, playerIds: ids, config, now: clock });
  const events: GameEvent[][] = [];
  const states: GameState[] = [s];
  const apply = (a: Action): boolean => {
    const r = applyAction(s, { ...a, at: ++clock } as Action);
    if (isViolation(r)) return false;
    s = r.state;
    events.push(r.events);
    states.push(s);
    return true;
  };
  for (let i = 0; i < 2500 && s.phase !== "finished"; i++) {
    if (s.phase === "swap") {
      for (let seat = 0; seat < players; seat++) if (!s.seats[seat].lockedSwap) apply({ type: "lockSwap", seat });
      continue;
    }
    let moved = false;
    for (let seat = 0; seat < players && !moved; seat++) {
      const a = botMove(s, seat);
      if (a && apply(a)) moved = true;
    }
    if (moved) continue;
    const deadlines = [s.interrupt?.deadline ?? 0, s.steal?.deadline ?? 0, s.turnDeadline].filter((d) => d > 0);
    if (deadlines.length === 0) break;
    clock = Math.max(clock, Math.min(...deadlines));
    if (!apply({ type: "resolveDeadline", at: clock })) break;
  }
  return { events, states, finished: s.phase === "finished" };
}

describe("rail events are public facts only", () => {
  test("20 replayed bot games: every event has a known type with exactly its allowed keys; cards are plain cards", () => {
    const seen = new Set<string>();
    let finished = 0;
    for (let i = 0; i < 20; i++) {
      const advanced = i % 2 === 0;
      const config = withTimers(advanced ? advancedConfig(1) : standardConfig(1));
      const run = playBots(`rail-events-${i}`, { ...config, prison: { ...config.prison, slap: i % 4 === 0 } }, 2 + (i % 3));
      if (run.finished) finished++;
      for (const batch of run.events) {
        for (const e of batch) {
          seen.add(e.type);
          const allowed = EVENT_KEYS[e.type];
          expect(allowed, `unknown event type ${e.type}`).toBeDefined();
          for (const key of Object.keys(e)) {
            if (key !== "type") expect(allowed, `${e.type} has key ${key}`).toContain(key);
          }
          const cards: { id: string }[] = [];
          if (e.type === "PLAYED") cards.push(...e.cards);
          if (e.type === "BLIND_FLIP_FAILED") cards.push(e.card);
          for (const c of cards) expect(Object.keys(c).sort()).toEqual(CARD_KEYS);
        }
        // and the batch survives the rail builder untouched
        const payload = railViewBody(GAME, run.states[run.states.length - 1], batch, 1);
        expect(payload.events).toBe(batch);
      }
    }
    expect(finished).toBeGreaterThanOrEqual(15);
    for (const t of ["SWAP_LOCKED", "PLAYED", "PICKED_UP", "PLAYER_OUT", "GAME_FINISHED"]) expect(seen.has(t), t).toBe(true);
  });

  test("every state of those games gives a spectator view with no hidden card", () => {
    for (let i = 0; i < 6; i++) {
      const run = playBots(`rail-states-${i}`, withTimers(advancedConfig(1)), 2 + (i % 3));
      for (const s of run.states) {
        const json = JSON.stringify(railViewBody(GAME, s, [], 1));
        for (const id of hiddenCardIds(s)) expect(json).not.toContain(`"${id}"`);
      }
    }
  });
});
