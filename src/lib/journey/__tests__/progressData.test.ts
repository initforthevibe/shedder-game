import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadJourneyProgress, pushJourneyProgress, toWire } from "../progressData";
import { pullProgress, pushProgress } from "../sync";

type Row = { level: number; star: number; updated_at: string; first_won_at: string };

/** A tiny stand-in for the service client: select().eq().limit() and upsert(). */
function fakeDb(rows: Row[], opts: { failSelect?: boolean; failUpsert?: boolean } = {}) {
  const upserts: Record<string, unknown>[][] = [];
  const db = {
    from: (table: string) => {
      expect(table).toBe("journey_progress");
      return {
        select: () => ({
          eq: (col: string, id: string) => {
            expect(col).toBe("profile_id");
            expect(id).toBe("me");
            return { limit: async () => (opts.failSelect ? { data: null, error: { code: "X" } } : { data: rows, error: null }) };
          },
        }),
        upsert: async (payload: Record<string, unknown>[]) => {
          upserts.push(payload);
          return { error: opts.failUpsert ? { code: "Y" } : null };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { db, upserts };
}

const NOW = new Date("2026-11-19T12:00:00Z");
const row = (level: number, star: number, ageMs = 86_400_000): Row => ({
  level,
  star,
  updated_at: new Date(NOW.getTime() - ageMs).toISOString(),
  first_won_at: "2026-11-01T00:00:00Z",
});

describe("loadJourneyProgress / pushJourneyProgress", () => {
  it("reads the best star per level and ignores rows that cannot be real", () => {
    const { db } = fakeDb([row(1, 2), row(2, 1), row(12, 3), row(3, 7), row(0, 1)]);
    return expect(loadJourneyProgress(db, "me")).resolves.toEqual({ 1: 2, 2: 1 });
  });
  it("is null when the read fails (callers refuse a locked key then)", async () => {
    expect(await loadJourneyProgress(fakeDb([], { failSelect: true }).db, "me")).toBeNull();
    expect(await pushJourneyProgress(fakeDb([], { failSelect: true }).db, "me", { 1: 1 }, NOW)).toBeNull();
  });
  it("writes only what passed the rules and answers the merged map", async () => {
    const { db, upserts } = fakeDb([row(1, 1)]);
    const out = await pushJourneyProgress(db, "me", { 1: 2, 2: 1, 5: 3 }, NOW);
    expect(out).toEqual({ 1: 2, 2: 1 });
    expect(upserts).toHaveLength(1);
    expect(upserts[0].map((r) => [r.level, r.star, r.profile_id])).toEqual([[1, 2, "me"], [2, 1, "me"]]);
    expect(upserts[0][0].updated_at).toBe(NOW.toISOString());
  });
  it("writes nothing when nothing passed, and still answers the stored map", async () => {
    const { db, upserts } = fakeDb([row(1, 3)]);
    expect(await pushJourneyProgress(db, "me", { 1: 1 }, NOW)).toEqual({ 1: 3 });
    expect(upserts).toHaveLength(0);
  });
  it("is null when the write fails", async () => {
    expect(await pushJourneyProgress(fakeDb([], { failUpsert: true }).db, "me", { 1: 1 }, NOW)).toBeNull();
  });
  it("toWire keeps levels 1 to 10 only", () => {
    expect(toWire({ 1: 2, 3: 1 })).toEqual({ "1": 2, "3": 1 });
    expect(toWire({})).toEqual({});
  });
});

describe("client sync: never throws, null on any failure", () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (impl: () => Promise<unknown>) => vi.stubGlobal("fetch", vi.fn(impl));
  const ok = (body: unknown) => async () => ({ ok: true, json: async () => body });

  it("pull returns the account's progress, parsed", async () => {
    stub(ok({ progress: { "1": 3, "2": 1 } }));
    expect(await pullProgress()).toEqual({ 1: 3, 2: 1 });
  });
  it("pull drops garbage and level jumps the same way local storage does", async () => {
    stub(ok({ progress: { "1": 3, "3": 2, "2": 9 } }));
    expect(await pullProgress()).toEqual({ 1: 3 });
  });
  it("push posts the whole map as JSON and returns the merged answer", async () => {
    const fetchMock = vi.fn(ok({ progress: { "1": 2 } }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await pushProgress({ 1: 2 })).toEqual({ 1: 2 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/journey/progress");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ progress: { "1": 2 } });
  });
  it("signed out, rate limited, offline or a broken body all give null", async () => {
    stub(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    expect(await pullProgress()).toBeNull();
    expect(await pushProgress({ 1: 1 })).toBeNull();
    stub(async () => {
      throw new Error("offline");
    });
    expect(await pullProgress()).toBeNull();
    expect(await pushProgress({ 1: 1 })).toBeNull();
    stub(async () => ({ ok: true, json: async () => { throw new Error("not json"); } }));
    expect(await pullProgress()).toBeNull();
    stub(ok(null));
    expect(await pullProgress()).toBeNull();
  });
});
