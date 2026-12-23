import { describe, expect, test } from "vitest";
import { HELD_EVENTS_TIMEOUT_MS, createHeldEvents } from "../heldEvents";

const flat = (batches: { events: string[] }[]) => batches.flatMap((b) => b.events);

describe("createHeldEvents", () => {
  test("the bound is about two seconds", () => {
    expect(HELD_EVENTS_TIMEOUT_MS).toBe(2000);
  });
  test("a broadcast ahead of the view is held until the view reaches its version", () => {
    const q = createHeldEvents<string>();
    expect(q.push(5, ["a"], 4)).toEqual([]);
    expect(q.pending()).toBe(1);
    expect(q.releaseThrough(4)).toEqual([]);
    expect(flat(q.releaseThrough(5))).toEqual(["a"]);
    expect(q.pending()).toBe(0);
  });
  test("a broadcast the view already covers is delivered at once (the dedupe path)", () => {
    const q = createHeldEvents<string>();
    expect(flat(q.push(5, ["a"], 5))).toEqual(["a"]);
    expect(flat(q.push(4, ["old"], 5))).toEqual(["old"]);
  });
  test("before any view is held nothing can be paired, so events wait for the first view", () => {
    const q = createHeldEvents<string>();
    expect(q.push(1, ["a"], null)).toEqual([]);
    expect(flat(q.releaseThrough(1))).toEqual(["a"]);
  });
  test("several broadcasts in flight come out in version order, whatever the arrival order", () => {
    const q = createHeldEvents<string>();
    q.push(7, ["seven"], 4);
    q.push(5, ["five"], 4);
    q.push(6, ["six"], 4);
    expect(flat(q.releaseThrough(6))).toEqual(["five", "six"]);
    expect(flat(q.releaseThrough(7))).toEqual(["seven"]);
  });
  test("a view that skips ahead releases everything up to it, in order", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["five"], 4);
    q.push(6, ["six"], 4);
    expect(flat(q.releaseThrough(9))).toEqual(["five", "six"]);
  });
  test("a stale view (superseded fetch) releases only what it covers", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["five"], 4);
    q.push(7, ["seven"], 4);
    expect(flat(q.releaseThrough(5))).toEqual(["five"]);
    expect(q.pending()).toBe(1);
  });
  test("a failed refetch or a timeout releases everything held, in order", () => {
    const q = createHeldEvents<string>();
    q.push(6, ["six"], 4);
    q.push(5, ["five"], 4);
    expect(flat(q.releaseAll())).toEqual(["five", "six"]);
    expect(q.pending()).toBe(0);
    expect(q.releaseAll()).toEqual([]);
  });
  test("a timeout for one batch releases it and every earlier one, not later ones", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["five"], 4);
    q.push(6, ["six"], 4);
    q.push(7, ["seven"], 4);
    expect(flat(q.releaseUpTo(6))).toEqual(["five", "six"]);
    expect(q.pending()).toBe(1);
  });
  test("a duplicate version is dropped, whether it is held or already delivered", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["five"], 4);
    expect(q.push(5, ["five again"], 4)).toEqual([]);
    expect(flat(q.releaseThrough(5))).toEqual(["five"]);
    expect(q.push(5, ["late echo"], 5)).toEqual([]);
  });
  test("a batch without a version cannot be paired and is delivered at once", () => {
    const q = createHeldEvents<string>();
    expect(flat(q.push(undefined, ["x"], 3))).toEqual(["x"]);
    expect(flat(q.push(undefined, ["y"], null))).toEqual(["y"]);
  });
  test("an empty batch is never held", () => {
    const q = createHeldEvents<string>();
    expect(q.push(5, [], 4)).toEqual([]);
    expect(q.pending()).toBe(0);
  });
  test("clear drops everything (unmount)", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["five"], 4);
    q.clear();
    expect(q.pending()).toBe(0);
    expect(q.releaseAll()).toEqual([]);
  });
  test("an action response and its echo carry the same version: the events come out once", () => {
    const q = createHeldEvents<string>();
    q.push(5, ["mine"], null); // from the action response, before the refetch
    expect(q.push(5, ["echo"], null)).toEqual([]);
    expect(flat(q.releaseThrough(5))).toEqual(["mine"]);
  });
});

// A tiny stand-in for `useGame`: the same calls in the same order, recording what the table sees.
function harness() {
  const q = createHeldEvents<string>();
  let viewVersion: number | null = null;
  const renders: { view: number | null; events: string[] }[] = [];
  const commit = (events: string[]) => renders.push({ view: viewVersion, events });
  return {
    broadcast(version: number, events: string[]) {
      const out = q.push(version, events, viewVersion);
      if (out.length) commit(out.flatMap((b) => b.events));
    },
    viewArrives(version: number) {
      viewVersion = version; // setView ...
      const out = q.releaseThrough(version); // ... and the events in the same tick
      commit(out.flatMap((b) => b.events));
    },
    renders,
  };
}

describe("the live pairing in both arrival orders", () => {
  test("broadcast first, view later: one render holds both", () => {
    const h = harness();
    h.viewArrives(4);
    h.renders.length = 0;
    h.broadcast(5, ["PLAYER_OUT"]);
    expect(h.renders).toEqual([]);
    h.viewArrives(5);
    expect(h.renders).toEqual([{ view: 5, events: ["PLAYER_OUT"] }]);
  });
  test("view first, broadcast later: the events arrive on top of the newer view, once", () => {
    const h = harness();
    h.viewArrives(5);
    h.renders.length = 0;
    h.broadcast(5, ["PLAYER_OUT"]);
    expect(h.renders).toEqual([{ view: 5, events: ["PLAYER_OUT"] }]);
  });
  test("two moves in flight: events never run ahead of their view", () => {
    const h = harness();
    h.viewArrives(4);
    h.renders.length = 0;
    h.broadcast(6, ["six"]);
    h.broadcast(5, ["five"]);
    h.viewArrives(5);
    h.viewArrives(6);
    expect(h.renders).toEqual([
      { view: 5, events: ["five"] },
      { view: 6, events: ["six"] },
    ]);
  });
});
