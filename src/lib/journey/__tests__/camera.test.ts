import { describe, expect, it } from "vitest";
import { cameraOffset } from "../camera";

describe("cameraOffset (the map slides so the focus sits in the middle of the window)", () => {
  it("centres the focus when the map has room on both sides", () => {
    // Map 1000 tall, window 200 tall, focus at 50 percent (500): the map moves up by 400.
    expect(cameraOffset(50, 200, 1000)).toBe(-400);
  });

  it("never shows past the top edge of the map", () => {
    expect(cameraOffset(0, 200, 1000)).toBe(0);
    expect(cameraOffset(5, 200, 1000)).toBe(0);
  });

  it("never shows past the bottom edge of the map", () => {
    expect(cameraOffset(100, 200, 1000)).toBe(-800);
    expect(cameraOffset(97, 200, 1000)).toBe(-800);
  });

  it("stays at 0 when the whole map fits in the window", () => {
    expect(cameraOffset(80, 1200, 1000)).toBe(0);
  });

  it("is 0 for a window or map that is not measured yet", () => {
    expect(cameraOffset(50, 0, 1000)).toBe(0);
    expect(cameraOffset(50, 200, 0)).toBe(0);
  });

  it("clamps a focus outside 0 to 100 percent", () => {
    expect(cameraOffset(-20, 200, 1000)).toBe(0);
    expect(cameraOffset(140, 200, 1000)).toBe(-800);
  });
});
