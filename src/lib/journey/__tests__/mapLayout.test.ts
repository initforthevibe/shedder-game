import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LEVEL_COUNT } from "../levels";
import {
  labelSide,
  MAP_HEIGHT,
  MAP_IMAGES,
  MAP_ROUTE,
  MAP_STOPS,
  MAP_WIDTH,
  mapWalkGeometry,
  smoothPath,
  stopFor,
  toImagePx,
} from "../mapLayout";
import { walkSegmentRange } from "../walk";

describe("map images", () => {
  it("are the two stacked halves, both present in public/", () => {
    expect(MAP_IMAGES).toHaveLength(2);
    for (const src of MAP_IMAGES) expect(existsSync(join(process.cwd(), "public", src))).toBe(true);
    expect(MAP_HEIGHT).toBe(MAP_WIDTH * (3272 / 1000));
  });
});

describe("stops", () => {
  it("has exactly one stop per level, in level order", () => {
    expect(MAP_STOPS).toHaveLength(LEVEL_COUNT);
    expect(MAP_STOPS.map((s) => s.levelId)).toEqual(Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1));
    for (let level = 1; level <= LEVEL_COUNT; level++) expect(stopFor(level)?.levelId).toBe(level);
    expect(stopFor(0)).toBeNull();
    expect(stopFor(LEVEL_COUNT + 1)).toBeNull();
  });
  it("lie inside the image, with room for a key at the edges", () => {
    for (const s of MAP_STOPS) {
      expect(s.x).toBeGreaterThan(5);
      expect(s.x).toBeLessThan(95);
      expect(s.y).toBeGreaterThan(0);
      expect(s.y).toBeLessThan(100);
    }
  });
  it("run from the top of the map (level 1) to the bottom (the castle), strictly downwards", () => {
    for (let i = 1; i < MAP_STOPS.length; i++) expect(MAP_STOPS[i].y).toBeGreaterThan(MAP_STOPS[i - 1].y);
    expect(MAP_STOPS[0].y).toBeLessThan(15);
    expect(MAP_STOPS[LEVEL_COUNT - 1].y).toBeGreaterThan(85);
  });
});

describe("route", () => {
  it("has one list of waypoints per hop, every point inside the image", () => {
    expect(MAP_ROUTE).toHaveLength(LEVEL_COUNT - 1);
    for (const seg of MAP_ROUTE) {
      expect(seg.length).toBeGreaterThanOrEqual(2);
      for (const p of seg) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(100);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(100);
      }
    }
  });
  it("connects each hop to its two stops, so the walker leaves and arrives exactly on them", () => {
    MAP_ROUTE.forEach((seg, i) => {
      expect(seg[0]).toEqual({ x: MAP_STOPS[i].x, y: MAP_STOPS[i].y });
      expect(seg[seg.length - 1]).toEqual({ x: MAP_STOPS[i + 1].x, y: MAP_STOPS[i + 1].y });
    });
  });
  it("never jumps: neighbouring waypoints are close, so the walk follows the painted path", () => {
    for (const seg of MAP_ROUTE) {
      for (let i = 1; i < seg.length; i++) {
        const a = toImagePx(seg[i - 1]);
        const b = toImagePx(seg[i]);
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(260);
      }
    }
  });
  it("makes progress down the map hop by hop (each hop ends lower than it starts)", () => {
    for (const seg of MAP_ROUTE) expect(seg[seg.length - 1].y).toBeGreaterThan(seg[0].y);
  });
});

describe("smoothPath", () => {
  it("starts and ends exactly on the first and last point", () => {
    const d = smoothPath([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 20 },
    ]);
    expect(d.startsWith("M 0 0")).toBe(true);
    expect(d.endsWith("L 20 20")).toBe(true);
  });
  it("handles one or two points and none", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M 1 2");
    expect(smoothPath([{ x: 1, y: 2 }, { x: 3, y: 4 }])).toBe("M 1 2 L 3 4");
  });
});

describe("mapWalkGeometry", () => {
  const geo = mapWalkGeometry();
  it("gives a point per stop and a path per hop, in image pixels", () => {
    expect(geo.box).toEqual({ w: MAP_WIDTH, h: MAP_HEIGHT });
    expect(geo.points).toHaveLength(LEVEL_COUNT);
    expect(geo.segments).toHaveLength(LEVEL_COUNT - 1);
    for (const p of geo.points) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(MAP_WIDTH);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(MAP_HEIGHT);
    }
  });
  it("lets the walker address a hop by the same segment indexes as the road", () => {
    expect(walkSegmentRange(3, 4).map((i) => geo.segments[i])).toEqual([geo.segments[2]]);
    for (const d of geo.segments) expect(d.startsWith("M ")).toBe(true);
  });
});

describe("labelSide", () => {
  it("gives every level a side, left or right, deterministically", () => {
    for (let level = 1; level <= LEVEL_COUNT; level++) {
      const side = labelSide(level);
      expect(["left", "right"]).toContain(side);
      expect(labelSide(level)).toBe(side);
    }
  });
  it("puts the label away from the path that runs beside the stop", () => {
    // Level 2 sits at the right end of a stretch of path that comes in from the left: label to the right.
    expect(labelSide(2)).toBe("right");
  });
});
