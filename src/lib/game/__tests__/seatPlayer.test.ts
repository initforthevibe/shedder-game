import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

// broadcast lives in api.ts, which also pulls in the Next/Supabase server client: mock the module.
const broadcast = vi.fn(async (...args: unknown[]) => {
  void args;
});
vi.mock("@/lib/game/api", () => ({ broadcast: (...args: unknown[]) => broadcast(...args) }));

import { seatPlayer } from "../seatPlayer";

const ROOM_ID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";
const ME = "me";

type Seat = { profile_id: string; seat: number };
type InsertError = { code: string; message: string } | null;

/**
 * Just enough of the Supabase query builder for seatPlayer:
 * rooms: select().eq(col, val).maybeSingle(); room_players: select().eq().order() and insert().
 * Each room_players read returns the next snapshot in `reads` (the last one repeats);
 * each insert returns the next entry of `insertErrors` (null = success).
 */
function fakeDb(opts: {
  room: { id: string; code: string; status: string } | null;
  reads: Seat[][];
  insertErrors?: InsertError[];
}) {
  const inserts: unknown[] = [];
  let readCount = 0;
  let insertCount = 0;

  const db = {
    from(table: string) {
      if (table === "rooms") {
        const filters: [string, unknown][] = [];
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => {
            filters.push([col, val]);
            return q;
          },
          maybeSingle: async () => {
            const r = opts.room;
            const hit = r && filters.every(([col, val]) => (r as Record<string, unknown>)[col] === val);
            return { data: hit ? { id: r.id, status: r.status } : null, error: null };
          },
        };
        return q;
      }
      if (table === "room_players") {
        return {
          select: () => {
            const q = {
              eq: () => q,
              order: async () => {
                const snapshot = opts.reads[Math.min(readCount, opts.reads.length - 1)];
                readCount++;
                return { data: snapshot, error: null };
              },
            };
            return q;
          },
          insert: async (row: unknown) => {
            inserts.push(row);
            const error = opts.insertErrors?.[insertCount] ?? null;
            insertCount++;
            return { error };
          },
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  };

  return { db: db as unknown as SupabaseClient, inserts, reads: () => readCount };
}

const lobbyRoom = { id: ROOM_ID, code: "ABC123", status: "lobby" };
const clash: InsertError = { code: "23505", message: "duplicate key value violates unique constraint" };
const seats = (...ids: string[]): Seat[] => ids.map((profile_id, seat) => ({ profile_id, seat }));

beforeEach(() => {
  broadcast.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("seatPlayer", () => {
  it("succeeds for an already-seated player without inserting or broadcasting", async () => {
    const { db, inserts } = fakeDb({ room: lobbyRoom, reads: [seats("host", ME)] });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: true, roomId: ROOM_ID });
    expect(inserts).toEqual([]);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("seats a new player at the highest seat + 1 and broadcasts once", async () => {
    const reads: Seat[][] = [[{ profile_id: "host", seat: 0 }, { profile_id: "b", seat: 2 }]];
    const { db, inserts } = fakeDb({ room: lobbyRoom, reads });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: true, roomId: ROOM_ID });
    expect(inserts).toEqual([{ room_id: ROOM_ID, profile_id: ME, seat: 3 }]);
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(broadcast).toHaveBeenCalledWith(`room:${ROOM_ID}`, "lobby", {});
  });

  it("returns room_full when a lost seat race leaves the room full", async () => {
    const { db, inserts } = fakeDb({
      room: lobbyRoom,
      reads: [seats("host", "b", "c"), seats("host", "b", "c", "winner")],
      insertErrors: [clash],
    });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "room_full" });
    expect(inserts).toHaveLength(1);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("refuses a full room without inserting", async () => {
    const { db, inserts } = fakeDb({ room: lobbyRoom, reads: [seats("host", "b", "c", "d")] });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "room_full" });
    expect(inserts).toEqual([]);
  });

  it("gives up with join_failed after three seat clashes", async () => {
    const { db, inserts } = fakeDb({
      room: lobbyRoom,
      reads: [seats("host")],
      insertErrors: [clash, clash, clash],
    });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "join_failed" });
    expect(inserts).toHaveLength(3);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("fails at once on an insert error that is not a seat clash", async () => {
    const { db, inserts } = fakeDb({
      room: lobbyRoom,
      reads: [seats("host")],
      insertErrors: [{ code: "23503", message: "foreign key violation" }],
    });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "join_failed" });
    expect(inserts).toHaveLength(1);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("refuses a room that is not in the lobby", async () => {
    const { db, inserts, reads } = fakeDb({
      room: { ...lobbyRoom, status: "playing" },
      reads: [seats("host")],
    });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "not_in_lobby" });
    expect(inserts).toEqual([]);
    expect(reads()).toBe(0);
  });

  it("returns not_in_lobby when the database refuses the seat because a start claimed the room", async () => {
    const { db, inserts } = fakeDb({
      room: lobbyRoom,
      reads: [seats("host")],
      insertErrors: [{ code: "P0001", message: "room_not_in_lobby" }],
    });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "not_in_lobby" });
    expect(inserts).toHaveLength(1);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it("returns room_not_found for a missing room", async () => {
    const { db, inserts } = fakeDb({ room: null, reads: [[]] });
    expect(await seatPlayer(db, { id: ROOM_ID }, ME)).toEqual({ ok: false, reason: "room_not_found" });
    expect(inserts).toEqual([]);
  });

  it("finds the room by join code", async () => {
    const { db, inserts } = fakeDb({ room: lobbyRoom, reads: [seats("host")] });
    expect(await seatPlayer(db, { code: "ABC123" }, ME)).toEqual({ ok: true, roomId: ROOM_ID });
    expect(inserts).toEqual([{ room_id: ROOM_ID, profile_id: ME, seat: 1 }]);
    expect(await seatPlayer(db, { code: "ZZZ999" }, ME)).toEqual({ ok: false, reason: "room_not_found" });
  });
});
