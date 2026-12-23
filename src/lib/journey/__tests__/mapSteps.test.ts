import { describe, expect, it } from "vitest";
import { LEVELS, LEVEL_COUNT } from "../levels";
import type { JourneyProgress } from "../progress";
import {
  blockedLine,
  frontierLevel,
  initialSteps,
  jumpTarget,
  mapStepReducer,
  standAnnouncement,
  stepTarget,
  swipeDir,
  type StepState,
} from "../mapSteps";

const P = (o: Record<number, 0 | 1 | 2 | 3>) => o as JourneyProgress;
const ALL = Object.fromEntries(LEVELS.map((l) => [l.id, 1])) as Record<number, 1>;

describe("frontierLevel (the first level you have not passed)", () => {
  it("is level 1 for a new player", () => {
    expect(frontierLevel(P({}))).toBe(1);
  });
  it("is the level after the last one passed (a soft pass counts like a win)", () => {
    expect(frontierLevel(P({ 1: 1, 2: 3 }))).toBe(3);
  });
  it("is the last level once every level is beaten", () => {
    expect(frontierLevel(P(ALL))).toBe(LEVEL_COUNT);
  });
  it("ignores a gap after it: the first unbeaten level wins", () => {
    expect(frontierLevel(P({ 1: 1, 3: 1 }))).toBe(2);
  });
});

describe("stepTarget", () => {
  it("walks up to the previous stop and down to the next", () => {
    expect(stepTarget(3, "up", 5)).toEqual({ kind: "move", to: 2 });
    expect(stepTarget(3, "down", 5)).toEqual({ kind: "move", to: 4 });
  });
  it("may walk down onto the frontier itself", () => {
    expect(stepTarget(4, "down", 5)).toEqual({ kind: "move", to: 5 });
  });
  it("is blocked going down on the frontier", () => {
    expect(stepTarget(5, "down", 5)).toEqual({ kind: "blocked", reason: "frontier" });
  });
  it("is blocked going up on the first stop", () => {
    expect(stepTarget(1, "up", 5)).toEqual({ kind: "blocked", reason: "start" });
  });
  it("is blocked going down on the last stop once all are beaten", () => {
    expect(stepTarget(LEVEL_COUNT, "down", LEVEL_COUNT)).toEqual({ kind: "blocked", reason: "end" });
  });
  it("calls the castle a frontier while it is not beaten", () => {
    expect(stepTarget(LEVEL_COUNT, "down", LEVEL_COUNT, false)).toEqual({ kind: "blocked", reason: "frontier" });
  });
});

describe("jumpTarget (tapping a visible stop)", () => {
  it("walks to any stop up to the frontier, forwards or back", () => {
    expect(jumpTarget(5, 2, 5)).toEqual({ kind: "move", to: 2 });
    expect(jumpTarget(2, 5, 5)).toEqual({ kind: "move", to: 5 });
  });
  it("is blocked past the frontier", () => {
    expect(jumpTarget(3, 6, 5)).toEqual({ kind: "blocked", reason: "frontier" });
  });
  it("is the same stop when you already stand on it", () => {
    expect(jumpTarget(3, 3, 5)).toEqual({ kind: "here" });
  });
});

describe("swipeDir (a vertical swipe on the window)", () => {
  it("moves on (down) when the finger goes up, back (up) when it goes down", () => {
    expect(swipeDir(0, -60)).toBe("down");
    expect(swipeDir(0, 60)).toBe("up");
  });
  it("ignores short or mostly sideways moves", () => {
    expect(swipeDir(0, -20)).toBeNull();
    expect(swipeDir(80, -50)).toBeNull();
  });
});

describe("blockedLine", () => {
  it("names the frontier level to beat", () => {
    expect(blockedLine(3)).toBe("Beat Harbour Tavern first.");
  });
});

describe("standAnnouncement", () => {
  it("says the level, its title and its state", () => {
    expect(standAnnouncement(3, P({ 1: 1, 2: 1, 3: 2 }))).toBe("Level 3, Harbour Tavern, beaten, 2 stars.");
    expect(standAnnouncement(1, P({ 1: 1 }))).toBe("Level 1, Grandma's Kitchen, beaten, 1 star.");
    expect(standAnnouncement(4, P({ 1: 1, 2: 1, 3: 1 }))).toBe("Level 4, Basement LAN Party, next up.");
  });
});

describe("mapStepReducer", () => {
  const s0 = initialSteps(3);
  const step = (s: StepState, dir: "up" | "down", frontier = 5) => mapStepReducer(s, { type: "step", dir, frontier });
  const end = (s: StepState, held: "up" | "down" | null = null, frontier = 5) => mapStepReducer(s, { type: "walkEnd", held, frontier });

  it("starts standing still on the given stop", () => {
    expect(s0).toEqual({ at: 3, followStart: true, walk: null, queued: null, bump: null });
  });

  it("follows local then cloud progress even if a step was blocked while loading", () => {
    const loading = step(initialSteps(1), "down", 1);
    const local = mapStepReducer(loading, { type: "syncStart", at: 4 });
    expect(local).toEqual(initialSteps(4));
    expect(mapStepReducer(local, { type: "syncStart", at: 11 })).toEqual(initialSteps(11));
  });

  it("preserves manual navigation and victory landings when progress arrives late", () => {
    const walking = step(s0, "up");
    const jumping = mapStepReducer(s0, { type: "jump", to: 1, frontier: 3 });
    const victory = mapStepReducer(s0, { type: "place", at: 4 });
    for (const state of [walking, end(walking), jumping, end(jumping), victory]) {
      expect(mapStepReducer(state, { type: "syncStart", at: 7 })).toBe(state);
    }
  });

  it("starts a one-hop walk and arrives at its end", () => {
    const s1 = step(s0, "down");
    expect(s1.walk).toEqual({ from: 3, to: 4 });
    expect(s1.at).toBe(3);
    const s2 = end(s1);
    expect(s2).toMatchObject({ at: 4, walk: null });
  });

  it("walks backwards too", () => {
    const s1 = step(s0, "up");
    expect(s1.walk).toEqual({ from: 3, to: 2 });
    expect(end(s1).at).toBe(2);
  });

  it("bumps instead of walking past the frontier, and counts each bump", () => {
    const at5 = initialSteps(5);
    const b1 = step(at5, "down");
    expect(b1.walk).toBeNull();
    expect(b1.bump).toEqual({ seq: 1, reason: "frontier" });
    expect(step(b1, "down").bump).toEqual({ seq: 2, reason: "frontier" });
  });

  it("queues one step pressed during a walk and plays it when the walk ends", () => {
    const s1 = step(s0, "down");
    const s2 = step(s1, "down");
    expect(s2.queued).toBe("down");
    expect(s2.walk).toEqual({ from: 3, to: 4 });
    const s3 = end(s2);
    expect(s3).toMatchObject({ at: 4, walk: { from: 4, to: 5 }, queued: null });
  });

  it("keeps walking while a key is held and stops with a bump at the frontier", () => {
    let s = step(initialSteps(2), "down");
    s = end(s, "down");
    expect(s.walk).toEqual({ from: 3, to: 4 });
    s = end(s, "down");
    expect(s.walk).toEqual({ from: 4, to: 5 });
    s = end(s, "down");
    expect(s.at).toBe(5);
    expect(s.walk).toBeNull();
    expect(s.bump?.reason).toBe("frontier");
  });

  it("jumps several stops in one walk", () => {
    const s = mapStepReducer(initialSteps(5), { type: "jump", to: 1, frontier: 5 });
    expect(s.walk).toEqual({ from: 5, to: 1 });
  });

  it("ignores a jump while walking and a jump to where you stand", () => {
    const walking = step(s0, "down");
    expect(mapStepReducer(walking, { type: "jump", to: 1, frontier: 5 })).toBe(walking);
    expect(mapStepReducer(s0, { type: "jump", to: 3, frontier: 5 })).toBe(s0);
  });

  it("moves you onto a given stop without walking (after a win walk)", () => {
    expect(mapStepReducer(s0, { type: "place", at: 4 })).toMatchObject({ at: 4, walk: null, queued: null });
  });

  it("never leaves you standing beyond the frontier", () => {
    expect(mapStepReducer(initialSteps(7), { type: "place", at: 7, frontier: 5 }).at).toBe(5);
  });
});
