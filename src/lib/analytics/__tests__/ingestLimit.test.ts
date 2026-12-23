import { describe, expect, it } from "vitest";
import { type Bucket, takeToken } from "../ingestLimit";

const opts = { burst: 3, perMinute: 60 }; // 1 token a second

describe("takeToken", () => {
  it("allows the burst, then refuses with a retry time", () => {
    const b = new Map<string, Bucket>();
    for (let i = 0; i < 3; i++) expect(takeToken(b, "a", 0, opts)).toEqual({ ok: true });
    expect(takeToken(b, "a", 0, opts)).toEqual({ ok: false, retryAfterSeconds: 1 });
  });
  it("refills over time and never above the burst", () => {
    const b = new Map<string, Bucket>();
    for (let i = 0; i < 3; i++) takeToken(b, "a", 0, opts);
    expect(takeToken(b, "a", 1_000, opts)).toEqual({ ok: true });
    expect(takeToken(b, "a", 1_000, opts).ok).toBe(false);
    expect(takeToken(b, "a", 3_600_000, opts).ok).toBe(true);
    expect(b.get("a")!.tokens).toBeLessThanOrEqual(2);
  });
  it("keeps addresses apart", () => {
    const b = new Map<string, Bucket>();
    for (let i = 0; i < 4; i++) takeToken(b, "a", 0, opts);
    expect(takeToken(b, "b", 0, opts)).toEqual({ ok: true });
  });
  it("defaults allow a 300 burst, and a normal capture flow is never limited", () => {
    const b = new Map<string, Bucket>();
    for (let i = 0; i < 300; i++) expect(takeToken(b, "a", 0).ok).toBe(true);
    expect(takeToken(b, "a", 0).ok).toBe(false);
    // one request every 2 seconds for an hour never runs dry
    const c = new Map<string, Bucket>();
    for (let t = 0; t < 3_600_000; t += 2_000) expect(takeToken(c, "x", t).ok).toBe(true);
  });
  it("bounds the number of tracked addresses", () => {
    const b = new Map<string, Bucket>();
    for (let i = 0; i < 50; i++) takeToken(b, `ip${i}`, i, { ...opts, maxTracked: 10 });
    expect(b.size).toBeLessThanOrEqual(10);
  });
});
