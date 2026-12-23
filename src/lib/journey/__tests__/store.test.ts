import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { JOURNEY_STORAGE_KEY } from "../progress";
import { SEEN_STORAGE_KEY } from "../rewards";

type StorageHandler = (e: { key: string | null }) => void;

function fakeWindow(opts: { throws?: boolean; initial?: Record<string, string> } = {}) {
  const data = new Map<string, string>(Object.entries(opts.initial ?? {}));
  const handlers: StorageHandler[] = [];
  const guard = () => {
    if (opts.throws) throw new Error("blocked");
  };
  const localStorage = {
    getItem: (k: string) => {
      guard();
      return data.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      guard();
      data.set(k, v);
    },
    removeItem: (k: string) => {
      guard();
      data.delete(k);
    },
  };
  const win = {
    localStorage,
    addEventListener: (type: string, h: StorageHandler) => {
      if (type === "storage") handlers.push(h);
    },
  };
  vi.stubGlobal("window", win);
  return { data, fire: (key: string | null) => handlers.forEach((h) => h({ key })) };
}

async function freshStore() {
  vi.resetModules();
  return import("../store");
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("journey store", () => {
  test("starts empty and records a win into storage", async () => {
    const w = fakeWindow();
    const s = await freshStore();
    expect(s.getJourneyProgress()).toEqual({});
    const next = s.recordJourneyWin(1, 1);
    expect(next).toEqual({ 1: 1 });
    expect(JSON.parse(w.data.get(JOURNEY_STORAGE_KEY)!)).toEqual({ v: 1, stars: { "1": 1 } });
  });

  test("returns the same object until the data changes (useSyncExternalStore needs it)", async () => {
    fakeWindow();
    const s = await freshStore();
    const a = s.getJourneyProgress();
    expect(s.getJourneyProgress()).toBe(a);
    s.recordJourneyWin(1, 1);
    const b = s.getJourneyProgress();
    expect(b).not.toBe(a);
    expect(s.getJourneyProgress()).toBe(b);
  });

  test("a first clean win saves all three stars and notifies sync once", async () => {
    const w = fakeWindow();
    const s = await freshStore();
    const seen = vi.fn();
    s.onJourneyProgressChange(seen);
    s.recordJourneyWin(1, 3);
    s.recordJourneyWin(1, 1);
    expect(JSON.parse(w.data.get(JOURNEY_STORAGE_KEY)!)).toEqual({ v: 1, stars: { "1": 3 } });
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenCalledWith({ 1: 3 });
  });

  test("a win the rules refuse changes nothing and fires nothing", async () => {
    fakeWindow();
    const s = await freshStore();
    const seen = vi.fn();
    s.onJourneyProgressChange(seen);
    s.recordJourneyWin(2, 1); // level 2 is locked
    s.recordJourneyWin(1, 4); // above the maximum
    expect(s.getJourneyProgress()).toEqual({});
    expect(seen).not.toHaveBeenCalled();
  });

  test("onJourneyProgressChange fires with the new progress after a win and after a reset, and unsubscribes", async () => {
    fakeWindow();
    const s = await freshStore();
    const seen = vi.fn();
    const off = s.onJourneyProgressChange(seen);
    s.recordJourneyWin(1, 1);
    expect(seen).toHaveBeenLastCalledWith({ 1: 1 });
    s.resetJourneyProgress();
    expect(seen).toHaveBeenLastCalledWith({});
    expect(seen).toHaveBeenCalledTimes(2);
    off();
    s.recordJourneyWin(1, 1);
    expect(seen).toHaveBeenCalledTimes(2);
  });

  test("a throwing listener does not break the store or the other listeners", async () => {
    fakeWindow();
    const s = await freshStore();
    const ok = vi.fn();
    s.onJourneyProgressChange(() => {
      throw new Error("boom");
    });
    s.onJourneyProgressChange(ok);
    expect(() => s.recordJourneyWin(1, 1)).not.toThrow();
    expect(ok).toHaveBeenCalledWith({ 1: 1 });
  });

  test("follows another tab through the storage event", async () => {
    const w = fakeWindow();
    const s = await freshStore();
    const seen = vi.fn();
    s.onJourneyProgressChange(seen);
    w.data.set(JOURNEY_STORAGE_KEY, JSON.stringify({ v: 1, stars: { "1": 2, "2": 1 } }));
    w.fire(JOURNEY_STORAGE_KEY);
    expect(seen).toHaveBeenLastCalledWith({ 1: 2, 2: 1 });
    w.fire("something.else");
    expect(seen).toHaveBeenCalledTimes(1);
  });

  test("garbage in storage reads as empty progress", async () => {
    fakeWindow({ initial: { [JOURNEY_STORAGE_KEY]: "{not json" } });
    const s = await freshStore();
    expect(s.getJourneyProgress()).toEqual({});
    fakeWindow({ initial: { [JOURNEY_STORAGE_KEY]: JSON.stringify({ "5": 3, "1": 9 }) } });
    const s2 = await freshStore();
    expect(s2.getJourneyProgress()).toEqual({});
  });

  test("blocked storage: reads are empty, wins live in memory for the sitting, nothing throws", async () => {
    fakeWindow({ throws: true });
    const s = await freshStore();
    expect(s.getJourneyProgress()).toEqual({});
    expect(() => s.recordJourneyWin(1, 1)).not.toThrow();
    expect(s.getJourneyProgress()).toEqual({ 1: 1 });
    s.markRewardsSeen(["journey-first-steps"]);
    expect([...s.getSeenRewards()]).toEqual(["journey-first-steps"]);
    s.resetJourneyProgress();
    expect(s.getJourneyProgress()).toEqual({});
  });

  test("no window (server render): empty progress", async () => {
    vi.resetModules();
    const s = await import("../store");
    expect(s.getJourneyProgress()).toEqual({});
    expect(s.getSeenRewards().size).toBe(0);
    expect(() => s.markRewardsSeen(["journey-first-steps"])).not.toThrow();
  });

  test("seen rewards accumulate and survive a reload", async () => {
    const w = fakeWindow();
    const s = await freshStore();
    s.markRewardsSeen(["journey-first-steps"]);
    s.markRewardsSeen(["legendary-card-shark", "journey-first-steps"]);
    expect(JSON.parse(w.data.get(SEEN_STORAGE_KEY)!).seen).toEqual(["journey-first-steps", "legendary-card-shark"]);
    const again = await freshStore();
    expect([...again.getSeenRewards()].sort()).toEqual(["journey-first-steps", "legendary-card-shark"]);
  });
});
