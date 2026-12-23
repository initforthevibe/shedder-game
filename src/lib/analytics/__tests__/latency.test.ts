import { afterEach, describe, expect, it } from "vitest";
import {
  LATENCY_SAMPLE_RATE,
  moveTimingProps,
  parseServerTimingTotal,
  reportMoveTiming,
  roundTo10,
  shouldSample,
} from "../latency";
import { resetSink, setSink } from "../track";

afterEach(() => resetSink());

describe("roundTo10", () => {
  it("rounds to the nearest 10", () => {
    expect(roundTo10(84)).toBe(80);
    expect(roundTo10(85)).toBe(90);
    expect(roundTo10(0)).toBe(0);
  });
  it("rejects bad values", () => {
    expect(roundTo10(-1)).toBeNull();
    expect(roundTo10(NaN)).toBeNull();
    expect(roundTo10(undefined)).toBeNull();
  });
});

describe("parseServerTimingTotal", () => {
  it("reads total", () => {
    expect(parseServerTimingTotal("load;dur=12.3, persist;dur=40, total;dur=90.5")).toBe(90.5);
    expect(parseServerTimingTotal("total;desc=x;dur=7")).toBe(7);
  });
  it("is null when absent or malformed", () => {
    expect(parseServerTimingTotal(null)).toBeNull();
    expect(parseServerTimingTotal("")).toBeNull();
    expect(parseServerTimingTotal("load;dur=1")).toBeNull();
    expect(parseServerTimingTotal("total;dur=abc")).toBeNull();
    expect(parseServerTimingTotal("total")).toBeNull();
  });
});

describe("shouldSample", () => {
  it("samples at most one in three", () => {
    expect(LATENCY_SAMPLE_RATE).toBeCloseTo(1 / 3);
    expect(shouldSample(() => 0)).toBe(true);
    expect(shouldSample(() => 0.33)).toBe(true);
    expect(shouldSample(() => 0.34)).toBe(false);
    expect(shouldSample(() => 0.99)).toBe(false);
  });
});

describe("moveTimingProps", () => {
  it("rounds and omits missing numbers", () => {
    expect(moveTimingProps({ kind: "own", actionMs: 234, serverMs: 91, viewMs: 449 })).toEqual({
      kind: "own", action_ms: 230, server_ms: 90, view_ms: 450,
    });
    expect(moveTimingProps({ kind: "remote", viewMs: 120 })).toEqual({ kind: "remote", view_ms: 120 });
    expect(moveTimingProps({ kind: "remote", viewMs: 20, via: "push" })).toEqual({ kind: "remote", view_ms: 20, via: "push" });
    expect(moveTimingProps({ kind: "remote", viewMs: 20, via: "bogus" as never })).toEqual({ kind: "remote", view_ms: 20 });
  });
});

describe("reportMoveTiming", () => {
  it("captures a sampled timing and skips the rest", () => {
    const calls: [string, unknown][] = [];
    setSink({ capture: (n, p) => calls.push([n, p]), captureException: () => {} });
    reportMoveTiming({ kind: "remote", viewMs: 123 }, () => 0.9);
    expect(calls).toEqual([]);
    reportMoveTiming({ kind: "remote", viewMs: 123 }, () => 0.1);
    expect(calls).toEqual([["live_move_timing", { kind: "remote", view_ms: 120 }]]);
  });
  it("skips a timing with no usable number", () => {
    const calls: unknown[] = [];
    setSink({ capture: (n) => calls.push(n), captureException: () => {} });
    reportMoveTiming({ kind: "own", serverMs: 50 }, () => 0);
    expect(calls).toEqual([]);
  });
  it("never throws", () => {
    setSink({ capture: () => { throw new Error("x"); }, captureException: () => {} });
    expect(() => reportMoveTiming({ kind: "own", actionMs: 10 }, () => 0)).not.toThrow();
  });
});
