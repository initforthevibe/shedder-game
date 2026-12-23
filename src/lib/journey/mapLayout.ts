import { LEVEL_COUNT } from "./levels";
import type { WalkGeometry } from "./walk";

/**
 * The illustrated clay map (DEV-834, slice 2 of `2026-11-20-journey-clay-map-design.md`): where the two
 * map images are, where each level's stop sits on them and which way the painted gold path runs between
 * two stops. Pure data and helpers, no React. Stops and waypoints are authored in pixels of the full
 * stacked image (the two halves one above the other) and published as percent of it, so the art can be
 * swapped by changing numbers only.
 */

/** The two halves, top first; each is `MAP_WIDTH` x `MAP_HALF_HEIGHT` and they share one path across the seam. */
export const MAP_IMAGES = ["/journey/map-top.webp", "/journey/map-bottom.webp"] as const;
export const MAP_WIDTH = 1000;
export const MAP_HALF_HEIGHT = 1636;
export const MAP_HEIGHT = MAP_HALF_HEIGHT * MAP_IMAGES.length;

export interface MapPoint {
  /** Percent of the full image width, 0 to 100. */
  x: number;
  /** Percent of the full image height, 0 to 100. */
  y: number;
}

export interface MapStop extends MapPoint {
  levelId: number;
}

const toPct = (px: readonly [number, number]): MapPoint => ({
  x: Math.round((px[0] / MAP_WIDTH) * 10000) / 100,
  y: Math.round((px[1] / MAP_HEIGHT) * 10000) / 100,
});

/**
 * Stops in image pixels, level 1 first, each on the painted path beside its landmark (cottage, festival,
 * tavern dock, bunker, disco dome, monastery, moon base, casino carpet, mansion gate, town hall plaza,
 * castle gate). Tuned by overlaying them on the art (see the PR notes), not the first-pass table of the spec.
 */
const STOPS_PX: readonly (readonly [number, number])[] = [
  [525, 255],
  [310, 578],
  [520, 895],
  [400, 1158],
  [500, 1470],
  [425, 1843],
  [487, 2050],
  [375, 2286],
  [500, 2505],
  [500, 2771],
  [506, 3055],
];

/**
 * The painted route between consecutive stops, in image pixels: entry i runs from stop i + 1 to stop i + 2,
 * first and last point being the stops themselves, the points between following the gold path.
 */
const ROUTE_PX: readonly (readonly (readonly [number, number])[])[] = [
  [[525, 255], [430, 205], [340, 225], [200, 265], [90, 320], [40, 400], [50, 480], [110, 525], [210, 555], [310, 578]],
  [[310, 578], [400, 590], [445, 615], [440, 650], [350, 690], [250, 730], [205, 780], [230, 830], [330, 865], [440, 885], [520, 895]],
  [[520, 895], [600, 920], [660, 970], [690, 1030], [660, 1090], [560, 1130], [430, 1155], [400, 1158]],
  [[400, 1158], [300, 1185], [225, 1235], [185, 1295], [200, 1365], [250, 1425], [330, 1458], [420, 1475], [500, 1470]],
  [[500, 1470], [495, 1560], [493, 1640], [614, 1643], [700, 1686], [740, 1750], [700, 1807], [600, 1826], [425, 1843]],
  [[425, 1843], [257, 1869], [143, 1890], [71, 1936], [75, 1961], [150, 2024], [375, 2042], [487, 2050]],
  [[487, 2050], [600, 2074], [737, 2124], [775, 2174], [725, 2236], [587, 2261], [375, 2286]],
  [[375, 2286], [225, 2305], [137, 2348], [119, 2411], [162, 2474], [312, 2499], [500, 2505]],
  [[500, 2505], [687, 2536], [812, 2561], [875, 2611], [906, 2661], [862, 2723], [700, 2755], [500, 2771]],
  [[500, 2771], [312, 2792], [225, 2848], [219, 2911], [250, 2942], [340, 3000], [430, 3040], [506, 3055]],
];

export const MAP_STOPS: readonly MapStop[] = STOPS_PX.map((p, i) => ({ levelId: i + 1, ...toPct(p) }));

/** Waypoints per hop in percent; `MAP_ROUTE[i]` joins level i + 1 to level i + 2. */
export const MAP_ROUTE: readonly (readonly MapPoint[])[] = ROUTE_PX.map((seg) => seg.map(toPct));

export function stopFor(level: number): MapStop | null {
  return MAP_STOPS.find((s) => s.levelId === level) ?? null;
}

/** Percent of the image to image pixels. */
export function toImagePx(p: MapPoint): { x: number; y: number } {
  return { x: (p.x / 100) * MAP_WIDTH, y: (p.y / 100) * MAP_HEIGHT };
}

/** The image's aspect ratio, width over height. */
export const MAP_ASPECT = MAP_WIDTH / MAP_HEIGHT;

/**
 * A smooth SVG path through the points: straight to the first midpoint, then a quadratic curve around
 * every inner point, straight to the last. It starts and ends exactly on the first and last point.
 */
export function smoothPath(points: readonly { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  const f = (n: number) => Math.round(n * 100) / 100;
  const [first, ...rest] = points;
  if (rest.length === 0) return `M ${f(first.x)} ${f(first.y)}`;
  if (rest.length === 1) return `M ${f(first.x)} ${f(first.y)} L ${f(rest[0].x)} ${f(rest[0].y)}`;
  let d = `M ${f(first.x)} ${f(first.y)}`;
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const m0 = mid(points[0], points[1]);
  d += ` L ${f(m0.x)} ${f(m0.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const m = mid(points[i], points[i + 1]);
    d += ` Q ${f(points[i].x)} ${f(points[i].y)} ${f(m.x)} ${f(m.y)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${f(last.x)} ${f(last.y)}`;
  return d;
}

/**
 * The walker's geometry on the map, in image pixels (so path length, and with it the walking speed, is
 * the same in x and y): one point per stop and one smooth path per hop following the painted route.
 */
export function mapWalkGeometry(): WalkGeometry {
  return {
    box: { w: MAP_WIDTH, h: MAP_HEIGHT },
    points: MAP_STOPS.map(toImagePx),
    segments: MAP_ROUTE.map((seg) => smoothPath(seg.map(toImagePx))),
  };
}

export type LabelSide = "left" | "right";

/** Hand picks where the computed side would hide a landmark (the mansion sits to the right of its stop). */
const LABEL_SIDE_OVERRIDE: Record<number, LabelSide> = { 9: "left" };

/**
 * Which side of a stop its label goes: away from where the painted path runs near the stop (so the label
 * does not hide the way), the right-hand side when the path is symmetric around it and the stop is on the
 * left half, else the left. Pure, from the route data.
 */
export function labelSide(level: number): LabelSide {
  const stop = stopFor(level);
  if (!stop) return "right";
  if (level in LABEL_SIDE_OVERRIDE) return LABEL_SIDE_OVERRIDE[level];
  const here = toImagePx(stop);
  let sum = 0;
  let n = 0;
  for (const seg of MAP_ROUTE) {
    for (const p of seg) {
      const q = toImagePx(p);
      if (Math.abs(q.y - here.y) <= 130 && Math.abs(q.x - here.x) <= 260) {
        sum += q.x - here.x;
        n += 1;
      }
    }
  }
  const mean = n > 0 ? sum / n : 0;
  if (Math.abs(mean) < 25) return stop.x <= 50 ? "right" : "left";
  return mean > 0 ? "left" : "right";
}

/** Stops and routes are one per level and hop; the number the tests pin. */
export const MAP_STOP_COUNT = LEVEL_COUNT;
