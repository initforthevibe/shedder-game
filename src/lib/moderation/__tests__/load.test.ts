import { beforeEach, describe, expect, it, vi } from "vitest";

const { rel, played } = vi.hoisted(() => ({
  rel: { value: { iFollow: false, followsMe: false } as { iFollow: boolean; followsMe: boolean } | null },
  played: { value: false as boolean | null },
}));
vi.mock("@/lib/follows/load", () => ({
  relation: async () => rel.value,
  playedWithPlayer: async () => played.value,
  profilesByIds: async () => new Map(),
}));

import { blockPlayer, createReport, clearTies } from "../load";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";

interface Call { table: string; op: string; args?: unknown }

/** A tiny thenable stand-in for the supabase query builder. `rows` answers a select; every write is recorded. */
function fakeDb(config: { blocks?: { blocked_id: string }[]; profileExists?: boolean; recentReports?: number; seated?: number; roomLeague?: string | null; leagueMembers?: string[]; railOk?: string[] }) {
  const calls: Call[] = [];
  const db = {
    // rail_access(room, uid, chat): true for the ids in config.railOk
    rpc(_name: string, args: { p_uid: string }) {
      return Promise.resolve({ data: (config.railOk ?? []).includes(args.p_uid), error: null });
    },
    from(table: string) {
      let op = "select";
      const q: Record<string, unknown> = {};
      const done = () => {
        calls.push({ table, op });
        if (table === "player_blocks" && op === "select") return { data: config.blocks ?? [], error: null };
        if (table === "profiles") return { data: config.profileExists === false ? null : { id: THEM }, error: null };
        if (table === "player_reports" && op === "select") return { data: [], count: config.recentReports ?? 0, error: null };
        if (table === "rooms") return { data: { league_id: config.roomLeague ?? null }, error: null };
        if (table === "league_members") return { data: (config.leagueMembers ?? []).map((profile_id) => ({ profile_id })), error: null };
        if (table === "room_players") return { data: Array.from({ length: config.seated ?? 0 }, () => ({})), error: null };
        return { data: null, error: null };
      };
      const chain = () => q;
      for (const m of ["select", "eq", "in", "gte", "or", "order", "limit", "neq"]) q[m] = chain;
      q.upsert = () => {
        op = "upsert";
        return q;
      };
      q.insert = (v: unknown) => {
        op = "insert";
        calls.push({ table, op, args: v });
        return Promise.resolve({ data: null, error: null });
      };
      q.delete = () => {
        op = "delete";
        return q;
      };
      q.maybeSingle = () => Promise.resolve(done());
      q.then = (res: (v: unknown) => unknown) => Promise.resolve(done()).then(res);
      return q;
    },
  };
  return { db: db as never, calls };
}

beforeEach(() => {
  rel.value = { iFollow: false, followsMe: false };
  played.value = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("blockPlayer", () => {
  it("writes nothing for a stranger, an unknown id or yourself, and still answers ok (no oracle)", async () => {
    const stranger = fakeDb({});
    expect(await blockPlayer(stranger.db, ME, THEM)).toBe("ok");
    expect(stranger.calls.some((c) => c.op === "upsert" || c.op === "delete")).toBe(false);

    played.value = true;
    const unknown = fakeDb({ profileExists: false });
    expect(await blockPlayer(unknown.db, ME, THEM)).toBe("ok");
    expect(unknown.calls.some((c) => c.op === "upsert")).toBe(false);

    const self = fakeDb({});
    expect(await blockPlayer(self.db, ME, ME)).toBe("ok");
    expect(self.calls.some((c) => c.op === "upsert")).toBe(false);
  });

  it("blocks a visible player and clears follows, pending invites and marks", async () => {
    played.value = true;
    const { db, calls } = fakeDb({});
    expect(await blockPlayer(db, ME, THEM)).toBe("ok");
    expect(calls.filter((c) => c.op === "upsert").map((c) => c.table)).toEqual(["player_blocks"]);
    expect(calls.filter((c) => c.op === "delete").map((c) => c.table).sort()).toEqual(["follows", "league_invite_marks", "league_invites"]);
  });

  it("answers limit at 200 blocks whatever the target, and stays idempotent for one already blocked", async () => {
    const full = Array.from({ length: 200 }, (_, i) => ({ blocked_id: `x${i}` }));
    const atCap = fakeDb({ blocks: full });
    expect(await blockPlayer(atCap.db, ME, THEM)).toBe("limit");
    expect(await blockPlayer(atCap.db, ME, "33333333-3333-4333-8333-333333333333")).toBe("limit");
    const again = fakeDb({ blocks: [...full.slice(1), { blocked_id: THEM }] });
    played.value = true;
    expect(await blockPlayer(again.db, ME, THEM)).toBe("ok");
  });
});

describe("clearTies", () => {
  it("removes follows, pending invites and marks in both directions", async () => {
    const { db, calls } = fakeDb({});
    expect(await clearTies(db, ME, THEM)).toBe(true);
    expect(calls.map((c) => c.table)).toEqual(["follows", "league_invites", "league_invite_marks"]);
  });
});

describe("createReport", () => {
  const input = { reportedId: THEM, kind: "player" as const, reason: "spam" as const, note: null, roomId: null, messageText: null };

  it("answers ok and writes nothing for yourself or an unknown player", async () => {
    const self = fakeDb({});
    expect(await createReport(self.db, ME, { ...input, reportedId: ME })).toBe("ok");
    expect(self.calls).toHaveLength(0);
    const unknown = fakeDb({ profileExists: false });
    expect(await createReport(unknown.db, ME, input)).toBe("ok");
    expect(unknown.calls.some((c) => c.op === "insert")).toBe(false);
  });

  it("writes one row, and no second row for the same reason within 24 hours", async () => {
    const first = fakeDb({ recentReports: 0 });
    expect(await createReport(first.db, ME, input)).toBe("ok");
    expect(first.calls.filter((c) => c.op === "insert")).toHaveLength(1);
    const dupe = fakeDb({ recentReports: 1 });
    expect(await createReport(dupe.db, ME, input)).toBe("ok");
    expect(dupe.calls.some((c) => c.op === "insert")).toBe(false);
  });

  it("keeps the room and message of a chat report only when both players sit in that room", async () => {
    const chat = { ...input, kind: "chat" as const, roomId: "33333333-3333-4333-8333-333333333333", messageText: "hi" };
    const both = fakeDb({ seated: 2 });
    await createReport(both.db, ME, chat);
    expect(both.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: chat.roomId, message_text: "hi" });
    const one = fakeDb({ seated: 1 });
    await createReport(one.db, ME, chat);
    expect(one.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: null, message_text: null });
  });

  it("keeps the room and message of a rail chat report when both players are members of the room's league", async () => {
    const chat = { ...input, kind: "chat" as const, roomId: "33333333-3333-4333-8333-333333333333", messageText: "hi" };
    const railed = fakeDb({ seated: 0, roomLeague: "league-1", leagueMembers: [ME, THEM] });
    expect(await createReport(railed.db, ME, chat)).toBe("ok");
    expect(railed.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: chat.roomId, message_text: "hi" });
    // A plain room, one who is no member, or a room without a league keeps neither, and still answers ok.
    // An outsider of a confirmed Public league and a member who both pass rail_access(chat) keep the context.
    const outsider = fakeDb({ seated: 0, roomLeague: "league-1", leagueMembers: [THEM], railOk: [ME, THEM] });
    expect(await createReport(outsider.db, ME, chat)).toBe("ok");
    expect(outsider.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: chat.roomId, message_text: "hi" });
    // Only one of the two passing is not enough.
    const half = fakeDb({ seated: 0, roomLeague: "league-1", leagueMembers: [THEM], railOk: [THEM] });
    await createReport(half.db, ME, chat);
    expect(half.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: null, message_text: null });
    for (const config of [
      { seated: 0, roomLeague: null, leagueMembers: [ME, THEM] },
      { seated: 0, roomLeague: "league-1", leagueMembers: [ME] },
    ]) {
      const f = fakeDb(config);
      expect(await createReport(f.db, ME, chat)).toBe("ok");
      expect(f.calls.find((c) => c.op === "insert")?.args).toMatchObject({ room_id: null, message_text: null });
    }
  });
});
