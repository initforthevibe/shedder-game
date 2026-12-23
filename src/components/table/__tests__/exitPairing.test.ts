import { describe, expect, test } from "vitest";
import { NO_PENDING, exitStep, type ExitLists } from "../moments/exitPairing";

const change = (prev: string[], finished: string[]): ExitLists => ({ prev, finished });

describe("exitStep", () => {
  test("paired: the list change and its batch in the same render decide at once", () => {
    const r = exitStep(NO_PENDING, change([], ["a"]), true);
    expect(r.decide).toEqual(change([], ["a"]));
    expect(r.next).toBe(NO_PENDING);
  });
  test("nothing changed: nothing happens and the state object is kept", () => {
    const r = exitStep(NO_PENDING, null, false);
    expect(r.decide).toBeNull();
    expect(r.next).toBe(NO_PENDING);
  });
  test("view first, batch inside the window: decided when the batch arrives, with the remembered lists", () => {
    const a = exitStep(NO_PENDING, change([], ["a"]), false);
    expect(a.decide).toBeNull();
    expect(a.next.view).toEqual(change([], ["a"]));
    const b = exitStep(a.next, null, true);
    expect(b.decide).toEqual(change([], ["a"]));
    expect(b.next).toBe(NO_PENDING);
  });
  test("batch first, view inside the window: decided when the list changes", () => {
    const a = exitStep(NO_PENDING, null, true);
    expect(a.decide).toBeNull();
    expect(a.next.batches).toBe(1);
    const b = exitStep(a.next, change([], ["a"]), false);
    expect(b.decide).toEqual(change([], ["a"]));
    expect(b.next).toBe(NO_PENDING);
  });
  test("view first, batch after the window: the window reset leaves the late batch silent", () => {
    const a = exitStep(NO_PENDING, change([], ["a"]), false);
    expect(a.next.view).not.toBeNull();
    // the caller's timer clears the pending state when the window ends
    const late = exitStep(NO_PENDING, null, true);
    expect(late.decide).toBeNull();
  });
  test("a view change that never gets a batch (a reload, a long absence) decides nothing, ever", () => {
    const a = exitStep(NO_PENDING, change([], ["a", "b", "c", "me"]), false);
    expect(a.decide).toBeNull();
    expect(exitStep(NO_PENDING, null, false).decide).toBeNull();
  });
  test("two exits in consecutive batches each decide once, with their own lists", () => {
    const one = exitStep(NO_PENDING, change([], ["a"]), true);
    const two = exitStep(one.next, change(["a"], ["a", "me"]), true);
    expect(one.decide).toEqual(change([], ["a"]));
    expect(two.decide).toEqual(change(["a"], ["a", "me"]));
  });
  test("two batches before their views: each view change finds its batch", () => {
    const a = exitStep(NO_PENDING, null, true);
    const b = exitStep(a.next, null, true);
    expect(b.next.batches).toBe(2);
    const v1 = exitStep(b.next, change([], ["a"]), false);
    expect(v1.decide).toEqual(change([], ["a"]));
    expect(v1.next.batches).toBe(1);
    const v2 = exitStep(v1.next, change(["a"], ["a", "me"]), false);
    expect(v2.decide).toEqual(change(["a"], ["a", "me"]));
    expect(v2.next).toBe(NO_PENDING);
  });
  test("two list changes before the batch arrive merge into one decision", () => {
    const a = exitStep(NO_PENDING, change([], ["a"]), false);
    const b = exitStep(a.next, change(["a"], ["a", "b"]), false);
    expect(b.next.view).toEqual(change([], ["a", "b"]));
    expect(exitStep(b.next, null, true).decide).toEqual(change([], ["a", "b"]));
  });
  test("an exit is decided exactly once: the second half finds nothing left to pair", () => {
    const a = exitStep(NO_PENDING, change([], ["a"]), true);
    expect(a.decide).not.toBeNull();
    const b = exitStep(a.next, null, false);
    expect(b.decide).toBeNull();
  });
  test("an older held list change is dropped when a live exit arrives with its batch (no old win replayed)", () => {
    // I won earlier, the tab was in the background: the change was held without a batch.
    const held = exitStep(NO_PENDING, change([], ["me"]), false);
    // Now someone else goes out second, batch and list together: decide on this render's lists only.
    const live = exitStep(held.next, change(["me"], ["me", "b"]), true);
    expect(live.decide).toEqual(change(["me"], ["me", "b"]));
    expect(live.next).toBe(NO_PENDING);
    // The earlier win is never decided later.
    expect(exitStep(live.next, null, true).decide).toBeNull();
  });
});
