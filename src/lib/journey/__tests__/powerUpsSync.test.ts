import { readFileSync } from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { loadSpent, pushSpent, saveSpent } from "../powerUpsData";
import { createPushQueue, pullSpent, pushSpentToAccount, reconcileSpent, syncSpentPowerUps } from "../powerUpSync";
import { ZERO_POWER_UPS, type PowerUpCounts } from "../powerUps";

const counts = (blockers: number, draws: number, startJokers: number): PowerUpCounts => ({ blockers, draws, startJokers });
const ROOT = path.resolve(__dirname, "../../../..");

type SpentRow = { blockers: unknown; draws: unknown; start_jokers: unknown };
interface Fake {
  db: SupabaseClient;
  upserts: { row: Record<string, unknown>; options: unknown }[];
}

/** A fake service client: journey_power_ups_spent and journey_progress, nothing else. */
function fakeDb(opts: { spent?: SpentRow[]; levels?: { level: number; star: number }[]; failSpent?: boolean; failProgress?: boolean; failUpsert?: boolean } = {}): Fake {
  const upserts: Fake["upserts"] = [];
  const db = {
    from: (table: string) => {
      if (table === "journey_power_ups_spent") {
        return {
          select: (cols: string) => {
            expect(cols).toBe("blockers, draws, start_jokers");
            return {
              eq: (col: string, id: string) => {
                expect(col).toBe("profile_id");
                expect(id).toBe("me");
                return { limit: async () => (opts.failSpent ? { data: null, error: { code: "X" } } : { data: opts.spent ?? [], error: null }) };
              },
            };
          },
          upsert: async (row: Record<string, unknown>, options: unknown) => {
            upserts.push({ row, options });
            return { error: opts.failUpsert ? { code: "Y" } : null };
          },
        };
      }
      expect(table).toBe("journey_progress");
      return {
        select: () => ({
          eq: () => ({
            limit: async () =>
              opts.failProgress
                ? { data: null, error: { code: "Z" } }
                : { data: (opts.levels ?? []).map((l) => ({ ...l, updated_at: "2026-01-01T00:00:00Z", first_won_at: "2026-01-01T00:00:00Z" })), error: null },
          }),
        }),
      };
    },
  } as unknown as SupabaseClient;
  return { db, upserts };
}

describe("loadSpent / saveSpent", () => {
  afterEach(() => vi.restoreAllMocks());

  test("no row is zeros; a row reads its three counts", async () => {
    expect(await loadSpent(fakeDb().db, "me")).toEqual(ZERO_POWER_UPS);
    expect(await loadSpent(fakeDb({ spent: [{ blockers: 1, draws: 2, start_jokers: 0 }] }).db, "me")).toEqual(counts(1, 2, 0));
  });

  test("a row with a bad value reads as zeros rather than throwing", async () => {
    expect(await loadSpent(fakeDb({ spent: [{ blockers: -1, draws: 2, start_jokers: 0 }] }).db, "me")).toEqual(ZERO_POWER_UPS);
  });

  test("a failed query is null and logs only a fixed string and a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadSpent(fakeDb({ failSpent: true }).db, "me")).toBeNull();
    expect(spy).toHaveBeenCalledWith("journey: power-ups load failed", { code: "X" });
  });

  test("saves one row for the caller only, as an upsert on the profile", async () => {
    const f = fakeDb();
    expect(await saveSpent(f.db, "me", counts(1, 2, 0), new Date("2026-02-03T04:05:06Z"))).toBe(true);
    expect(f.upserts[0].row).toEqual({ profile_id: "me", blockers: 1, draws: 2, start_jokers: 0, updated_at: "2026-02-03T04:05:06.000Z" });
    expect(f.upserts[0].options).toEqual({ onConflict: "profile_id" });
  });

  test("a failed save is false and logs only a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await saveSpent(fakeDb({ failUpsert: true }).db, "me", ZERO_POWER_UPS)).toBe(false);
    expect(spy).toHaveBeenCalledWith("journey: power-ups save failed", { code: "Y" });
  });
});

describe("pushSpent (the server's rule)", () => {
  afterEach(() => vi.restoreAllMocks());

  test("stores max(stored, sent) capped at what the stored progress earned", async () => {
    // level 3 and 4 passed: earned blockers 1, draws 2, startJokers 1
    const f = fakeDb({ spent: [{ blockers: 0, draws: 1, start_jokers: 0 }], levels: [{ level: 3, star: 1 }, { level: 4, star: 1 }] });
    expect(await pushSpent(f.db, "me", counts(1, 0, 1))).toEqual(counts(1, 1, 1));
    expect(f.upserts[0].row).toMatchObject({ blockers: 1, draws: 1, start_jokers: 1 });
  });

  test("a sent count above what was earned is cut down to earned", async () => {
    const f = fakeDb({ levels: [{ level: 3, star: 1 }] });
    expect(await pushSpent(f.db, "me", counts(5, 9, 5))).toEqual(counts(0, 2, 0));
  });

  test("spent never goes down: a smaller push leaves the stored count", async () => {
    const f = fakeDb({ spent: [{ blockers: 1, draws: 2, start_jokers: 1 }], levels: [{ level: 3, star: 1 }, { level: 4, star: 1 }] });
    expect(await pushSpent(f.db, "me", ZERO_POWER_UPS)).toEqual(counts(1, 2, 1));
  });

  test("if the progress cannot be loaded nothing is written and the answer is null (never capped against empty progress)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = fakeDb({ failProgress: true });
    expect(await pushSpent(f.db, "me", counts(1, 1, 1))).toBeNull();
    expect(f.upserts).toHaveLength(0);
  });

  test("if the stored spent cannot be loaded nothing is written", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = fakeDb({ failSpent: true, levels: [{ level: 3, star: 1 }] });
    expect(await pushSpent(f.db, "me", counts(0, 1, 0))).toBeNull();
    expect(f.upserts).toHaveLength(0);
  });

  test("a failed write is null", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await pushSpent(fakeDb({ failUpsert: true, levels: [{ level: 3, star: 1 }] }).db, "me", counts(0, 1, 0))).toBeNull();
  });
});

describe("reconcileSpent", () => {
  test("says who must be told, merging by max", () => {
    expect(reconcileSpent(counts(1, 0, 0), counts(0, 0, 0))).toMatchObject({ merged: counts(1, 0, 0), writeLocal: false, pushServer: true });
    expect(reconcileSpent(counts(0, 0, 0), counts(0, 2, 0))).toMatchObject({ merged: counts(0, 2, 0), writeLocal: true, pushServer: false });
    expect(reconcileSpent(counts(1, 0, 0), counts(1, 0, 0))).toMatchObject({ writeLocal: false, pushServer: false });
    expect(reconcileSpent(counts(1, 0, 0), counts(0, 2, 0))).toMatchObject({ merged: counts(1, 2, 0), writeLocal: true, pushServer: true });
  });
});

describe("pullSpent / pushSpentToAccount (browser side)", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("pull reads the account's spent counts", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ spent: counts(1, 2, 0) }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await pullSpent()).toEqual(counts(1, 2, 0));
    expect(fetchMock).toHaveBeenCalledWith("/api/journey/power-ups", { credentials: "same-origin", cache: "no-store" });
  });

  test("push posts exactly { spent } and reads the answer", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(init.body as string)).toEqual({ spent: counts(1, 0, 0) });
      return new Response(JSON.stringify({ spent: counts(1, 0, 0) }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await pushSpentToAccount(counts(1, 0, 0))).toEqual(counts(1, 0, 0));
  });

  test("never throws: a failed or odd answer is null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    expect(await pullSpent()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ spent: "x" }), { status: 200 })));
    expect(await pullSpent()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await pullSpent()).toBeNull();
    expect(await pushSpentToAccount(ZERO_POWER_UPS)).toBeNull();
  });
});

describe("syncSpentPowerUps", () => {
  test("merges by max, writes the device when the account knew more and tells the account when the device did", async () => {
    const set = vi.fn();
    const push = vi.fn(async () => null);
    await syncSpentPowerUps({ pull: async () => counts(0, 2, 0), push, get: () => counts(1, 0, 0), set });
    expect(set).toHaveBeenCalledWith(counts(1, 2, 0));
    expect(push).toHaveBeenCalledWith(counts(1, 2, 0));
  });

  test("a signed-out or failed pull does nothing (no write, no push)", async () => {
    const set = vi.fn();
    const push = vi.fn(async () => null);
    await syncSpentPowerUps({ pull: async () => null, push, get: () => counts(1, 0, 0), set });
    expect(set).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  test("the account's answer to a push is merged in too, never lowering the device", async () => {
    const set = vi.fn();
    const push = vi.fn(async () => counts(0, 0, 0));
    await syncSpentPowerUps({ pull: async () => counts(0, 0, 0), push, get: () => counts(1, 0, 0), set });
    expect(set).not.toHaveBeenCalledWith(counts(0, 0, 0));
  });
});

describe("the hook does power-ups only after the progress has landed (ruling R7)", () => {
  const text = readFileSync(path.join(ROOT, "src/components/journey/useJourneySync.ts"), "utf8");

  test("syncSpentPowerUps is called after the progress pull, merge and push", () => {
    const at = text.indexOf("syncSpentPowerUps(");
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(text.indexOf("await pullProgress()"));
    expect(at).toBeGreaterThan(text.indexOf("await pushProgress(merged)"));
  });

  test("changes are pushed from onSpentChange, and both subscriptions are cleaned up", () => {
    expect(text).toMatch(/onSpentChange\(/);
    expect(text).toMatch(/unsubscribeSpent\?\.\(\)/);
  });
});

describe("createPushQueue (spent waits for the progress push)", () => {
  test("a push queued later starts only after an earlier slow one settled", async () => {
    const queued = createPushQueue();
    const log: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const progress = queued(async () => {
      log.push("progress:start");
      await gate;
      log.push("progress:end");
    });
    const spent = queued(async () => {
      log.push("spent:start");
    });
    await Promise.resolve();
    expect(log).toEqual(["progress:start"]);
    release();
    await Promise.all([progress, spent]);
    expect(log).toEqual(["progress:start", "progress:end", "spent:start"]);
  });

  test("a failed push does not block the next one", async () => {
    const queued = createPushQueue();
    const first = queued(async () => {
      throw new Error("offline");
    });
    await expect(first).rejects.toThrow("offline");
    await expect(queued(async () => "ok")).resolves.toBe("ok");
  });

  test("the hook pushes progress and spent through the same queue", () => {
    const text = readFileSync(path.join(ROOT, "src/components/journey/useJourneySync.ts"), "utf8");
    expect(text).toMatch(/queued\(\(\) => pushProgress\(progress\)\)/);
    expect(text).toMatch(/queued\(\(\) => pushSpentToAccount\(spent\)\)/);
  });
});
