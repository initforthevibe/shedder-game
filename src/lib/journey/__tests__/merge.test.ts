import { describe, expect, test } from "vitest";
import { mergeProgress, sameProgress } from "../merge";
import { parseProgress } from "../progress";

describe("mergeProgress", () => {
  test("per level the higher star wins", () => {
    expect(mergeProgress({ 1: 1, 2: 3 }, { 1: 3, 2: 1, 3: 1 })).toEqual({ 1: 3, 2: 3, 3: 1 });
  });
  test("either side may be empty", () => {
    expect(mergeProgress({}, {})).toEqual({});
    expect(mergeProgress({ 1: 2 }, {})).toEqual({ 1: 2 });
    expect(mergeProgress({}, { 1: 2, 2: 1 })).toEqual({ 1: 2, 2: 1 });
  });
  test("is symmetric and idempotent", () => {
    const a = { 1: 3, 2: 1 } as const;
    const b = { 1: 1, 2: 2, 3: 1 } as const;
    expect(mergeProgress(a, b)).toEqual(mergeProgress(b, a));
    const m = mergeProgress(a, b);
    expect(mergeProgress(m, m)).toEqual(m);
    expect(mergeProgress(m, a)).toEqual(m);
  });
  test("of two valid maps the result is valid (a level only after the one before it)", () => {
    const m = mergeProgress({ 1: 1, 2: 1, 3: 1 }, { 1: 3 });
    expect(parseProgress(m)).toEqual(m);
  });
  test("stars never go down and levels outside 1 to 11 are not carried", () => {
    expect(mergeProgress({ 1: 3 }, { 1: 1 })[1]).toBe(3);
    expect(mergeProgress({ 12: 3 } as never, { 0: 2 } as never)).toEqual({});
  });
  test("does not change its inputs", () => {
    const a = { 1: 1 } as const;
    const b = { 1: 2 } as const;
    mergeProgress(a, b);
    expect(a).toEqual({ 1: 1 });
    expect(b).toEqual({ 1: 2 });
  });
});

describe("sameProgress", () => {
  test("compares star per level", () => {
    expect(sameProgress({ 1: 1 }, { 1: 1 })).toBe(true);
    expect(sameProgress({ 1: 1 }, { 1: 2 })).toBe(false);
    expect(sameProgress({}, { 1: 1 })).toBe(false);
    expect(sameProgress({}, {})).toBe(true);
  });
});
