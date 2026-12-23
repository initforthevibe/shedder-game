import { describe, expect, it } from "vitest";
import { LEVELS } from "../levels";
import type { JourneyProgress } from "../progress";
import { greetingFor, restingLevel, walkBetween, walkDurationMs, walkSegmentRange, walkSpan } from "../walk";

const P = (o: Record<number, 1 | 2 | 3>) => o as JourneyProgress;

describe("walkBetween (the walk plays only when a level was newly passed)", () => {
  it("walks from the level you just passed to the next one", () => {
    expect(walkBetween(P({}), P({ 1: 1 }))).toEqual({ from: 1, to: 2 });
    expect(walkBetween(P({ 1: 1, 2: 1 }), P({ 1: 1, 2: 1, 3: 1 }))).toEqual({ from: 3, to: 4 });
  });
  it("does not walk when nothing was passed (a loss or a quit)", () => {
    expect(walkBetween(P({ 1: 1 }), P({ 1: 1 }))).toBeNull();
    expect(walkBetween(P({}), P({}))).toBeNull();
  });
  it("does not walk for a higher star on a level that was already beaten (a replay)", () => {
    expect(walkBetween(P({ 1: 1, 2: 1 }), P({ 1: 2, 2: 1 }))).toBeNull();
    expect(walkBetween(P({ 1: 1 }), P({ 1: 3 }))).toBeNull();
  });
  it("does not walk after the last level (there is nowhere to go)", () => {
    const nine = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 1])) as Record<number, 1>;
    expect(walkBetween(P(nine), P({ ...nine, 11: 1 }))).toBeNull();
  });
  it("does not walk on a reload or when both sides are the same finished state", () => {
    const all = Object.fromEntries(LEVELS.map((l) => [l.id, 1])) as Record<number, 1>;
    expect(walkBetween(P(all), P(all))).toBeNull();
  });
});

describe("restingLevel", () => {
  it("is the level to play next, the last level once everything is beaten", () => {
    expect(restingLevel(P({}))).toBe(1);
    expect(restingLevel(P({ 1: 1, 2: 1 }))).toBe(3);
    const all = Object.fromEntries(LEVELS.map((l) => [l.id, 1])) as Record<number, 1>;
    expect(restingLevel(P(all))).toBe(LEVELS.length);
  });
});

describe("walkDurationMs", () => {
  it("takes about 700 ms per hop, never under 500 ms or over 1800 ms", () => {
    expect(walkDurationMs(1)).toBe(700);
    expect(walkDurationMs(2)).toBe(1400);
    expect(walkDurationMs(5)).toBe(1800);
    expect(walkDurationMs(0)).toBe(500);
  });
});

describe("walkSegmentRange", () => {
  it("lists the road segments between two levels, inclusive of every hop", () => {
    expect(walkSegmentRange(1, 2)).toEqual([0]);
    expect(walkSegmentRange(3, 5)).toEqual([2, 3]);
  });
  it("is empty when there is no hop", () => {
    expect(walkSegmentRange(4, 4)).toEqual([]);
  });
});

describe("greetingFor", () => {
  it("is the intro line of the stop you arrive at, with its speaker", () => {
    const g = greetingFor(3);
    expect(g).toEqual({ speaker: LEVELS[2].intro.speaker, text: LEVELS[2].intro.text });
  });
  it("is null for a level that does not exist", () => {
    expect(greetingFor(99)).toBeNull();
  });
});

describe("walkSpan (forwards and backwards)", () => {
  it("lists the hops of a forward walk in order", () => {
    expect(walkSpan({ from: 2, to: 4 })).toEqual({ segments: [1, 2], reverse: false });
  });
  it("uses the same hops for a backward walk and runs them in reverse", () => {
    expect(walkSpan({ from: 4, to: 2 })).toEqual({ segments: [1, 2], reverse: true });
    expect(walkSpan({ from: 2, to: 1 })).toEqual({ segments: [0], reverse: true });
  });
  it("has no hops when from and to are the same stop", () => {
    expect(walkSpan({ from: 3, to: 3 })).toEqual({ segments: [], reverse: false });
  });
});
