import { describe, expect, test } from "vitest";
import { latchRun } from "../useSendLatch";

describe("latchRun", () => {
  test("ignores a second call while the first is in flight", async () => {
    const latch = { inFlight: false };
    let calls = 0;
    let release: () => void = () => {};
    const first = latchRun(latch, () => {}, async () => {
      calls += 1;
      await new Promise<void>((r) => (release = r));
    });
    await latchRun(latch, () => {}, async () => {
      calls += 1;
    });
    expect(calls).toBe(1);
    release();
    await first;
    expect(latch.inFlight).toBe(false);
  });

  test("releases the latch when the send rejects, so it can be tried again", async () => {
    const latch = { inFlight: false };
    const pending: boolean[] = [];
    await expect(
      latchRun(latch, (p) => pending.push(p), async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(latch.inFlight).toBe(false);
    expect(pending).toEqual([true, false]);
    let again = 0;
    await latchRun(latch, (p) => pending.push(p), async () => {
      again += 1;
    });
    expect(again).toBe(1);
  });
});
