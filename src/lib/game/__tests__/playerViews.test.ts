import { describe, expect, test } from "vitest";
import { basicConfig, createGame } from "@/engine";
import type { GameState } from "@/engine";
import { MAX_VIEW_PAYLOAD_BYTES, buildMoveMessages, buildPlayerViewMessages, playerViewBody } from "../playerViews";

const ROOM = "11111111-1111-4111-8111-111111111111";
const GAME = "22222222-2222-4222-8222-222222222222";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function game(ids = [A, B, C]): GameState {
  return { ...createGame({ seed: "views", playerIds: ids, config: basicConfig(1), now: 1_000 }), version: 12 };
}

describe("buildPlayerViewMessages", () => {
  test("N seats give N messages, each on that player's own private topic", () => {
    const s = game();
    const msgs = buildPlayerViewMessages(ROOM, GAME, s, 5_000);
    expect(msgs).toHaveLength(3);
    expect(msgs.map((m) => m.topic)).toEqual([A, B, C].map((id) => `room:${ROOM}:u:${id}`));
    for (const m of msgs) {
      expect(m.event).toBe("view");
      expect(m.private).toBe(true);
    }
  });

  test("each message carries only its recipient's view: own seat, own hand, version and game", () => {
    const s = game();
    const msgs = buildPlayerViewMessages(ROOM, GAME, s, 5_000);
    msgs.forEach((m, i) => {
      const p = m.payload as ReturnType<typeof playerViewBody> & { gameId: string; version: number };
      expect(p.gameId).toBe(GAME);
      expect(p.version).toBe(12);
      expect(p.seat).toBe(i);
      expect(p.view.youSeat).toBe(i);
      expect(p.view.seats[i].hand).toEqual(s.seats[i].hand);
      p.view.seats.forEach((sv, j) => {
        if (j !== i) expect(sv.hand).toBeNull();
      });
      expect(p.serverNow).toBe(5_000);
    });
  });

  test("no message contains another seat's hand card ids, and none contains any face-down card id", () => {
    const s = game();
    const msgs = buildPlayerViewMessages(ROOM, GAME, s, 5_000);
    msgs.forEach((m, i) => {
      const json = JSON.stringify(m);
      s.seats.forEach((seat, j) => {
        if (j !== i) for (const c of seat.hand) expect(json, `seat ${j} hand card in message for ${i}`).not.toContain(`"${c.id}"`);
      });
      s.seats.forEach((seat) => {
        for (const c of seat.hole) expect(json).not.toContain(`"${c.id}"`);
      });
      for (const c of s.drawPile) expect(json).not.toContain(`"${c.id}"`);
    });
  });

  test("a pushed view is exactly what GET /view returns for that player (same builder)", () => {
    const s = game();
    const [first] = buildPlayerViewMessages(ROOM, GAME, s, 7_000);
    const body = playerViewBody(s, A, 7_000);
    expect(first.payload).toEqual({ gameId: GAME, version: 12, ...body });
  });

  test("a player who is not seated gets no view body seat (null) and the builder never addresses non-seats", () => {
    const s = game();
    expect(playerViewBody(s, "dddddddd-dddd-4ddd-8ddd-dddddddddddd", 1).seat).toBeNull();
    const topics = buildPlayerViewMessages(ROOM, GAME, s, 1).map((m) => m.topic);
    expect(topics.some((t) => t.endsWith("dddddddd-dddd-4ddd-8ddd-dddddddddddd"))).toBe(false);
  });

  test("a malformed player id or room id is never turned into a topic", () => {
    const bad = game(["not-a-uuid", B, C]);
    const msgs = buildPlayerViewMessages(ROOM, GAME, bad, 1);
    expect(msgs).toHaveLength(2);
    expect(buildPlayerViewMessages("nope", GAME, game(), 1)).toEqual([]);
  });

  test("a message over the size guard is left out (the player falls back to the refetch)", () => {
    const s = game();
    const card = s.drawPile[0];
    s.pile = Array.from({ length: 4000 }, () => card);
    expect(JSON.stringify(playerViewBody(s, A, 1)).length).toBeGreaterThan(MAX_VIEW_PAYLOAD_BYTES);
    expect(buildPlayerViewMessages(ROOM, GAME, s, 1)).toEqual([]);
  });

  test("the move's one call: a small public-room update first (version + events only), then the views", () => {
    const s = game();
    const msgs = buildMoveMessages(ROOM, GAME, s, [], 9);
    expect(msgs).toHaveLength(1 + 3);
    const [update, ...views] = msgs;
    expect(update.topic).toBe(`room:${ROOM}`);
    expect(update.event).toBe("update");
    expect(Object.keys(update.payload as object).sort()).toEqual(["events", "finished", "gameId", "version"]);
    expect(views.every((m) => m.event === "view" && m.topic.includes(":u:"))).toBe(true);
    // nothing but the per-player topics may carry a hand
    for (const seat of s.seats) for (const c of seat.hand) expect(JSON.stringify(update)).not.toContain(`"${c.id}"`);
  });

  test("a real view is far below the size guard", () => {
    const s = game();
    const [m] = buildPlayerViewMessages(ROOM, GAME, s, 1);
    expect(JSON.stringify(m.payload).length).toBeLessThan(MAX_VIEW_PAYLOAD_BYTES / 4);
  });
});
