import { describe, expect, test } from "vitest";
import { redAtMs, RED_AT_MS } from "../Countdown";

describe("redAtMs", () => {
  test("windows of five seconds or more turn red for the last five seconds", () => {
    expect(redAtMs(6000)).toBe(RED_AT_MS);
    expect(redAtMs(20000)).toBe(RED_AT_MS);
    expect(redAtMs(5000)).toBe(RED_AT_MS);
  });
  test("a shorter window (the 3 s slap) is red only in its last third", () => {
    expect(redAtMs(3000)).toBe(1000);
  });
  test("no known length: the five-second rule", () => {
    expect(redAtMs(undefined)).toBe(RED_AT_MS);
  });
});
