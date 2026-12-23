import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ZERO_POWER_UPS } from "../powerUps";
import { JOURNEY_STORAGE_KEY } from "../progress";

const KEY = "shithead.journey.powerUps";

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
  vi.stubGlobal("window", {
    localStorage,
    addEventListener: (type: string, h: StorageHandler) => {
      if (type === "storage") handlers.push(h);
    },
  });
  return { data, fire: (key: string | null) => handlers.forEach((h) => h({ key })) };
}

async function fresh() {
  vi.resetModules();
  const spent = await import("../powerUpStore");
  const progress = await import("../store");
  return { ...spent, ...progress };
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("power-up spent store", () => {
  test("starts at zero, round trips through storage", async () => {
    const w = fakeWindow();
    const s = await fresh();
    expect(s.getSpentPowerUps()).toEqual(ZERO_POWER_UPS);
    s.setSpentPowerUps({ blockers: 1, draws: 0, startJokers: 0 });
    expect(s.getSpentPowerUps()).toEqual({ blockers: 1, draws: 0, startJokers: 0 });
    expect(JSON.parse(w.data.get(KEY)!)).toEqual({ blockers: 1, draws: 0, startJokers: 0 });
    const again = await fresh();
    expect(again.getSpentPowerUps()).toEqual({ blockers: 1, draws: 0, startJokers: 0 });
  });

  test("setSpentPowerUps merges by max and never lowers a count", async () => {
    fakeWindow();
    const s = await fresh();
    s.setSpentPowerUps({ blockers: 1, draws: 2, startJokers: 0 });
    s.setSpentPowerUps({ blockers: 0, draws: 1, startJokers: 1 });
    expect(s.getSpentPowerUps()).toEqual({ blockers: 1, draws: 2, startJokers: 1 });
  });

  test("recordSpent adds to what is there", async () => {
    fakeWindow();
    const s = await fresh();
    s.recordSpent({ blockers: 0, draws: 1, startJokers: 0 });
    const next = s.recordSpent({ blockers: 1, draws: 1, startJokers: 0 });
    expect(next).toEqual({ blockers: 1, draws: 2, startJokers: 0 });
    expect(s.getSpentPowerUps()).toEqual(next);
  });

  test("recordSpent of nothing changes nothing and notifies nobody", async () => {
    fakeWindow();
    const s = await fresh();
    const listener = vi.fn();
    s.onSpentChange(listener);
    s.recordSpent(ZERO_POWER_UPS);
    s.setSpentPowerUps(ZERO_POWER_UPS);
    expect(listener).not.toHaveBeenCalled();
  });

  test("listeners hear changes, with the new counts, until they unsubscribe", async () => {
    fakeWindow();
    const s = await fresh();
    const listener = vi.fn();
    const off = s.onSpentChange(listener);
    s.recordSpent({ blockers: 1, draws: 0, startJokers: 0 });
    expect(listener).toHaveBeenCalledWith({ blockers: 1, draws: 0, startJokers: 0 });
    off();
    s.recordSpent({ blockers: 1, draws: 0, startJokers: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("garbage in storage reads as zero and never throws", async () => {
    fakeWindow({ initial: { [KEY]: "not json" } });
    const s = await fresh();
    expect(s.getSpentPowerUps()).toEqual(ZERO_POWER_UPS);
    fakeWindow({ initial: { [KEY]: '{"blockers":-3,"draws":1,"startJokers":0}' } });
    expect((await fresh()).getSpentPowerUps()).toEqual(ZERO_POWER_UPS);
  });

  test("blocked storage keeps the sitting going in memory", async () => {
    fakeWindow({ throws: true });
    const s = await fresh();
    s.recordSpent({ blockers: 0, draws: 1, startJokers: 0 });
    expect(s.getSpentPowerUps()).toEqual({ blockers: 0, draws: 1, startJokers: 0 });
  });

  test("another tab's write is followed through the storage event", async () => {
    const w = fakeWindow();
    const s = await fresh();
    const listener = vi.fn();
    s.onSpentChange(listener);
    w.data.set(KEY, JSON.stringify({ blockers: 0, draws: 2, startJokers: 0 }));
    w.fire(KEY);
    expect(listener).toHaveBeenCalledWith({ blockers: 0, draws: 2, startJokers: 0 });
  });
});

describe("inventory (earned from progress minus spent)", () => {
  test("nothing earned and nothing spent is zero", async () => {
    fakeWindow();
    expect((await fresh()).getPowerUpInventory()).toEqual(ZERO_POWER_UPS);
  });

  test("progress earns, spending subtracts", async () => {
    fakeWindow();
    const s = await fresh();
    s.setJourneyProgress({ 1: 1, 2: 1, 3: 1, 4: 1 });
    expect(s.getPowerUpInventory()).toEqual({ blockers: 1, draws: 2, startJokers: 1 });
    s.recordSpent({ blockers: 1, draws: 1, startJokers: 0 });
    expect(s.getPowerUpInventory()).toEqual({ blockers: 0, draws: 1, startJokers: 1 });
  });

  test("a server spent row that arrives before the progress never makes the inventory negative and is not lost", async () => {
    fakeWindow();
    const s = await fresh();
    s.setSpentPowerUps({ blockers: 1, draws: 0, startJokers: 0 });
    expect(s.getPowerUpInventory()).toEqual(ZERO_POWER_UPS);
    // A stored progress is a valid chain (a level only opens after the one before it), so 1 and 2 come with 3 and 4.
    s.setJourneyProgress({ 1: 1, 2: 1, 3: 1, 4: 1 });
    expect(s.getPowerUpInventory()).toEqual({ blockers: 0, draws: 2, startJokers: 1 });
    expect(s.getSpentPowerUps()).toEqual({ blockers: 1, draws: 0, startJokers: 0 });
  });

  test("progress is read from its own key, untouched by the spent store", async () => {
    const w = fakeWindow({ initial: { [JOURNEY_STORAGE_KEY]: JSON.stringify({ v: 1, stars: { 1: 1, 2: 1, 3: 1 } }) } });
    const s = await fresh();
    s.recordSpent({ blockers: 0, draws: 1, startJokers: 0 });
    expect(JSON.parse(w.data.get(JOURNEY_STORAGE_KEY)!)).toEqual({ v: 1, stars: { 1: 1, 2: 1, 3: 1 } });
  });
});
