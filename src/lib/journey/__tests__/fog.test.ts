import { describe, expect, it } from "vitest";
import { fogFrontier, fogTopPct, FOG_MARGIN_PX, pinVisible } from "../fog";
import { LEVEL_COUNT } from "../levels";
import { MAP_HEIGHT, stopFor, toImagePx } from "../mapLayout";

describe("fogTopPct (where the mist starts)", () => {
  it("starts a margin below the frontier stop", () => {
    for (const level of [1, 3, 5, 9]) {
      const y = toImagePx(stopFor(level)!).y;
      expect(fogTopPct(level)).toBeCloseTo(((y + FOG_MARGIN_PX) / MAP_HEIGHT) * 100, 5);
    }
  });

  it("moves down the map as the frontier moves on", () => {
    for (let level = 1; level < LEVEL_COUNT - 1; level++) {
      expect(fogTopPct(level + 1)!).toBeGreaterThan(fogTopPct(level)!);
    }
  });

  it("keeps the next stop beyond the frontier under the mist", () => {
    for (let level = 1; level < LEVEL_COUNT; level++) {
      expect(stopFor(level + 1)!.y).toBeGreaterThan(fogTopPct(level)!);
    }
  });

  it("is gone at the castle: nothing lies beyond the last stop", () => {
    expect(fogTopPct(LEVEL_COUNT)).toBeNull();
  });
});

describe("fogFrontier (what the mist covers while a win walk is waiting)", () => {
  it("is the real frontier without a walk", () => {
    expect(fogFrontier(4, null, false)).toBe(4);
  });
  it("holds at the stop you came from until the mist has lifted", () => {
    expect(fogFrontier(4, { from: 3, to: 4 }, false)).toBe(3);
    expect(fogFrontier(4, { from: 3, to: 4 }, true)).toBe(4);
  });
});

describe("pinVisible", () => {
  it("shows every stop up to the frontier and none beyond it", () => {
    expect(pinVisible(1, 3)).toBe(true);
    expect(pinVisible(3, 3)).toBe(true);
    expect(pinVisible(4, 3)).toBe(false);
    expect(pinVisible(LEVEL_COUNT, LEVEL_COUNT)).toBe(true);
  });
});
