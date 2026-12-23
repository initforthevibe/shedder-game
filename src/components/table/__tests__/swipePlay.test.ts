import { describe, expect, test } from "vitest";
import { isDrop } from "../dragPlay";
import {
  FLICK_MIN_TRAVEL_PX,
  FLICK_MIN_VELOCITY,
  PHONE_DROP_SLOP_PX,
  SWIPE_GIVE_UP_PX,
  SWIPE_LOCK_PX,
  isFlick,
  stepSwipe,
  swipeIntent,
  type SwipeEvent,
  type SwipeState,
} from "../swipePlay";

describe("swipeIntent", () => {
  test("under the lock distance is still a possible tap", () => {
    expect(swipeIntent(0, 0)).toBe("undecided");
    expect(swipeIntent(9, -9)).toBe("undecided");
    expect(swipeIntent(-9, 9)).toBe("undecided");
  });
  test("a mostly upward move is a swipe", () => {
    expect(swipeIntent(0, -SWIPE_LOCK_PX)).toBe("swipe");
    expect(swipeIntent(3, -12)).toBe("swipe");
    expect(swipeIntent(-5, -30)).toBe("swipe");
  });
  test("a sideways move first is a scroll, left or right", () => {
    expect(swipeIntent(SWIPE_LOCK_PX, 0)).toBe("scroll");
    expect(swipeIntent(-14, -3)).toBe("scroll");
    expect(swipeIntent(14, 6)).toBe("scroll");
  });
  test("the 1.2 ratio edge: up must be at least 1.2 x sideways", () => {
    expect(swipeIntent(10, -12)).toBe("swipe");
    expect(swipeIntent(10, -11.9)).toBe("undecided"); // 11.9 < 12, but sideways is not more than up: waits
    expect(swipeIntent(11, -12)).toBe("undecided");
    expect(swipeIntent(12, -11)).toBe("scroll");
  });
  test("a downward move is a cancel, not a scroll or a swipe", () => {
    expect(swipeIntent(0, SWIPE_LOCK_PX)).toBe("cancel");
    expect(swipeIntent(4, 20)).toBe("cancel");
  });
  test("an upward move that is more sideways than up scrolls", () => {
    expect(swipeIntent(20, -12)).toBe("scroll");
  });
  test("a 45 degree diagonal waits, then gives up", () => {
    expect(swipeIntent(12, -12)).toBe("undecided");
    const d = SWIPE_GIVE_UP_PX / Math.SQRT2;
    expect(swipeIntent(d, -d)).toBe("cancel");
  });
});

describe("isFlick", () => {
  const up = (pairs: Array<[number, number]>) => pairs.map(([y, t]) => ({ x: 0, y, t }));
  test("fast and far enough up plays", () => {
    // 50px up in 60ms: 0.83 px/ms
    expect(isFlick(up([[300, 0], [270, 30], [250, 60]]), 300)).toBe(true);
  });
  test("exactly at the speed and travel thresholds counts", () => {
    const dt = FLICK_MIN_TRAVEL_PX / FLICK_MIN_VELOCITY;
    expect(isFlick(up([[300, 0], [300 - FLICK_MIN_TRAVEL_PX, dt]]), 300)).toBe(true);
  });
  test("too slow does not", () => {
    expect(isFlick(up([[300, 0], [250, 200]]), 300)).toBe(false);
  });
  test("too short does not, however fast", () => {
    expect(isFlick(up([[300, 0], [265, 10]]), 300)).toBe(false);
  });
  test("a finger that rests before lifting is not a flick", () => {
    // fast up early, then 150ms still: the window holds only the rest
    expect(isFlick(up([[300, 0], [250, 30], [240, 60], [240, 210]]), 300)).toBe(false);
  });
  test("only the last 80ms count: an old burst does not carry a slow end", () => {
    expect(isFlick(up([[300, 0], [250, 40], [245, 140], [240, 220]]), 300)).toBe(false);
  });
  test("travel is measured from the press, not the window", () => {
    expect(isFlick(up([[300, 0], [290, 40], [270, 80]]), 300)).toBe(false); // 30px total
  });
  test("downward and empty input never flick", () => {
    expect(isFlick(up([[300, 0], [350, 30]]), 300)).toBe(false);
    expect(isFlick([], 300)).toBe(false);
    expect(isFlick(up([[200, 5]]), 300)).toBe(false); // one sample: no speed
  });
});

describe("the phone drop zone", () => {
  const rect = { left: 100, top: 100, right: 200, bottom: 200 };
  test("pile plus 48px, bigger than the desktop's 24", () => {
    expect(PHONE_DROP_SLOP_PX).toBe(48);
    expect(isDrop({ x: 52, y: 150, rect, margin: PHONE_DROP_SLOP_PX })).toBe(true);
    expect(isDrop({ x: 51, y: 150, rect, margin: PHONE_DROP_SLOP_PX })).toBe(false);
    expect(isDrop({ x: 150, y: 248, rect, margin: PHONE_DROP_SLOP_PX })).toBe(true);
    expect(isDrop({ x: 150, y: 249, rect, margin: PHONE_DROP_SLOP_PX })).toBe(false);
    expect(isDrop({ x: 76, y: 150, rect })).toBe(true); // sanity: the default is the desktop's 24
    expect(isDrop({ x: 60, y: 150, rect })).toBe(false);
  });
});

describe("stepSwipe session", () => {
  const down = (id = 1, x = 100, y = 500, t = 0, primary = true): SwipeEvent => ({ type: "down", id, x, y, t, primary });
  const move = (x: number, y: number, t: number, o: Partial<{ id: number; over: boolean; outside: boolean }> = {}): SwipeEvent => ({
    type: "move", id: o.id ?? 1, x, y, t, over: o.over ?? false, outside: o.outside ?? false,
  });
  const up = (x: number, y: number, t: number, over = false, id = 1): SwipeEvent => ({ type: "up", id, x, y, t, over });
  const run = (events: SwipeEvent[], from: SwipeState = { phase: "idle" }) => {
    let state = from;
    const effects: string[] = [];
    let swallow = false;
    for (const e of events) {
      const s = stepSwipe(state, e);
      state = s.state;
      if (s.effect !== "none") effects.push(s.effect);
      if (s.swallow) swallow = true;
    }
    return { state, effects, swallow };
  };

  test("a tap: no effect, no swallow, back to idle", () => {
    const r = run([down(), move(102, 499, 20), up(102, 499, 60)]);
    expect(r).toEqual({ state: { phase: "idle" }, effects: [], swallow: false });
  });
  test("an upward move begins the drag, release over the pile drops and swallows the click", () => {
    const r = run([down(), move(100, 480, 30), move(100, 300, 400, { over: true }), up(100, 300, 800, true)]);
    expect(r.effects).toEqual(["begin", "drag", "drop"]);
    expect(r.swallow).toBe(true);
    expect(r.state.phase).toBe("idle");
  });
  test("a slow release away from the pile plays nothing but still swallows the click", () => {
    const r = run([down(), move(100, 480, 30), move(100, 420, 600), up(100, 420, 1400, false)]);
    expect(r.effects).toEqual(["begin", "drag", "end"]);
    expect(r.swallow).toBe(true);
  });
  test("a fast short upward release plays without reaching the pile", () => {
    const r = run([down(), move(100, 470, 40), move(100, 440, 70), up(100, 430, 90, false)]);
    expect(r.effects).toEqual(["begin", "drag", "drop"]);
  });
  test("a sideways start is a scroll: nothing begins, nothing is swallowed, even if it later moves up", () => {
    const r = run([down(), move(112, 500, 20), move(130, 440, 60), up(130, 300, 90, true)]);
    expect(r.effects).toEqual([]);
    expect(r.swallow).toBe(false);
    expect(r.state.phase).toBe("idle");
  });
  test("a downward start does nothing", () => {
    const r = run([down(), move(100, 515, 20), move(100, 400, 60), up(100, 300, 90, true)]);
    expect(r.effects).toEqual([]);
  });
  test("a second finger is ignored while a session runs, and its moves and release change nothing", () => {
    const first = run([down(1), move(100, 480, 30)]);
    expect(first.state.phase).toBe("dragging");
    const r = run([down(2, 300, 500, 40), move(300, 300, 50, { id: 2, over: true }), up(300, 300, 60, true, 2)], first.state);
    expect(r.effects).toEqual([]);
    expect(r.state).toEqual(first.state);
  });
  test("a non-primary pointer never starts a session", () => {
    expect(run([down(1, 100, 500, 0, false)]).state.phase).toBe("idle");
  });
  test("pointercancel mid-drag plays nothing and swallows; before a drag it is silent", () => {
    const mid = run([down(), move(100, 480, 30), { type: "cancel", id: 1 }]);
    expect(mid.effects).toEqual(["begin", "end"]);
    expect(mid.swallow).toBe(true);
    const early = run([down(), { type: "cancel", id: 1 }]);
    expect(early.effects).toEqual([]);
    expect(early.swallow).toBe(false);
  });
  test("leaving the table column mid-drag cancels; a release afterwards plays nothing", () => {
    const r = run([down(), move(100, 480, 30), move(-20, 300, 80, { outside: true, over: true }), up(100, 300, 120, true)]);
    expect(r.effects).toEqual(["begin", "end"]);
    expect(r.swallow).toBe(true);
  });
  test("sliding back below the press point mid-drag cancels", () => {
    const r = run([down(), move(100, 470, 30), move(100, 520, 80), up(100, 300, 120, true)]);
    expect(r.effects).toEqual(["begin", "end"]);
  });
  test("a release of the other finger id does not end the session", () => {
    const first = run([down(1), move(100, 470, 30)]);
    const r = run([up(100, 300, 100, true, 9)], first.state);
    expect(r.effects).toEqual([]);
    expect(r.state.phase).toBe("dragging");
  });
});
