/*
 * Geometry of the "Shithead" ribbon over a seat's avatar ring (ShitheadRibbon.tsx).
 *
 * Units: the avatar box is 100 x 100 (its ring is the circle of radius 50 around (50, 50); the
 * box includes the 3px ink border). The ribbon is drawn in the same units, so it scales with the
 * avatar in every size tier without any size of its own.
 *
 * The front band is a slice of a ring whose centre sits BELOW the avatar's centre (a flatter curve
 * than the avatar), so its inner edge touches the ring only around the top and leaves it towards
 * the ends. Its inner edge dips OVERLAP units into the ring at the very top, which is less than
 * the 3px ink border at every avatar size (the outline's inner half included), so it never covers
 * the face. The two tails sit a little further in and further round, behind the ring, and end in
 * a V notch.
 */

/** Avatar radius and centre, in avatar units. */
export const AVATAR_R = 50;
const CX = 50;
const CY = 50;

/** How far below the avatar's centre the band's curve is centred (bigger = flatter). */
export const CURVE_DROP = 30;
/** How deep the band's inner edge reaches into the ring at the top. */
export const OVERLAP = 1.8;
/** Band thickness. */
export const BAND = 32;
/** Half the band's angle, in degrees from straight up. */
export const BAND_HALF_DEG = 32;

/** Tails: how far in (towards the curve's centre) from the band, their thickness, their angles and the notch. */
const TAIL_IN = 9;
const TAIL_THICK = 24;
const TAIL_START_DEG = BAND_HALF_DEG - 6;
const TAIL_END_DEG = BAND_HALF_DEG + 15;
const TAIL_NOTCH_DEG = 6;

/** Radii of the band's edges and of the text line, around the curve's centre. */
export const R_IN = AVATAR_R - OVERLAP + CURVE_DROP;
export const R_OUT = R_IN + BAND;
export const R_TEXT = R_IN + BAND / 2;
const TAIL_R_IN = R_IN - TAIL_IN;
const TAIL_R_OUT = TAIL_R_IN + TAIL_THICK;

/** Space left free at each end of the text line, inside the band's ends, in avatar units. */
export const WORD_MARGIN = 3.6;

/** Room for the 3px outline and the 2px offset shadow round the shapes, in avatar units (generous for the smallest avatar). */
const PAD = 8;

export type Pt = { x: number; y: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A point at radius `r` around the curve's centre, `deg` degrees from straight up (positive: to the right). */
export function onCurve(r: number, deg: number): Pt {
  const a = rad(deg);
  return { x: CX + r * Math.sin(a), y: CY + CURVE_DROP - r * Math.cos(a) };
}

/** Distance of a point from the avatar's centre. */
export function fromAvatarCentre(p: Pt): number {
  return Math.hypot(p.x - CX, p.y - CY);
}

const f = (n: number) => Math.round(n * 100) / 100;
const xy = (p: Pt) => `${f(p.x)} ${f(p.y)}`;

/** An arc of radius r from a to b (degrees), clockwise when a < b. */
function arc(r: number, to: Pt, clockwise: boolean): string {
  return `A ${f(r)} ${f(r)} 0 0 ${clockwise ? 1 : 0} ${xy(to)}`;
}

function bandPath(): string {
  const a = onCurve(R_OUT, -BAND_HALF_DEG);
  const b = onCurve(R_OUT, BAND_HALF_DEG);
  const c = onCurve(R_IN, BAND_HALF_DEG);
  const d = onCurve(R_IN, -BAND_HALF_DEG);
  return `M ${xy(a)} ${arc(R_OUT, b, true)} L ${xy(c)} ${arc(R_IN, d, false)} Z`;
}

/** One tail; `side` 1 is the right one, -1 the left. */
function tailPath(side: 1 | -1): string {
  const s = (deg: number) => side * deg;
  const o0 = onCurve(TAIL_R_OUT, s(TAIL_START_DEG));
  const o1 = onCurve(TAIL_R_OUT, s(TAIL_END_DEG));
  const notch = onCurve((TAIL_R_IN + TAIL_R_OUT) / 2, s(TAIL_END_DEG - TAIL_NOTCH_DEG));
  const i1 = onCurve(TAIL_R_IN, s(TAIL_END_DEG));
  const i0 = onCurve(TAIL_R_IN, s(TAIL_START_DEG));
  const cw = side === 1;
  return `M ${xy(o0)} ${arc(TAIL_R_OUT, o1, cw)} L ${xy(notch)} L ${xy(i1)} ${arc(TAIL_R_IN, i0, !cw)} Z`;
}

/** The text line along the middle of the band, left to right. */
function textPath(): string {
  return `M ${xy(onCurve(R_TEXT, -BAND_HALF_DEG))} ${arc(R_TEXT, onCurve(R_TEXT, BAND_HALF_DEG), true)}`;
}

export interface RibbonGeometry {
  /** SVG viewBox, in avatar units. */
  viewBox: string;
  /** Where the SVG sits over the avatar box, in % of the avatar's width (= height). */
  box: { left: number; top: number; width: number; height: number };
  band: string;
  tails: [string, string];
  text: string;
  /** Length of the text line, in avatar units. */
  textLength: number;
  /** The length "SHITHEAD" is set to on that line (textLength), centred, leaving WORD_MARGIN at each end. */
  wordLength: number;
  /** The band's width (no tails), as a fraction of the avatar's width. */
  bandWidthRatio: number;
  /** How far the ribbon rises above the avatar's top, as a fraction of the avatar's width. */
  rise: number;
  /** The ribbon's whole width (tails included), as a fraction of the avatar's width. */
  widthRatio: number;
  /** Corners of the shapes, for the tests. */
  corners: { bandInner: [Pt, Pt]; bandOuter: [Pt, Pt]; tailInnerStart: Pt; tailOuterEnd: Pt; tailInnerEnd: Pt };
}

export function ribbonGeometry(): RibbonGeometry {
  const lineLength = R_TEXT * rad(2 * BAND_HALF_DEG);
  const top = CY + CURVE_DROP - R_OUT;
  const tailOuterEnd = onCurve(TAIL_R_OUT, TAIL_END_DEG);
  const tailInnerEnd = onCurve(TAIL_R_IN, TAIL_END_DEG);
  const right = Math.max(tailOuterEnd.x, onCurve(R_OUT, BAND_HALF_DEG).x);
  const bottom = Math.max(tailInnerEnd.y, onCurve(R_IN, BAND_HALF_DEG).y);
  const minX = CX - (right - CX) - PAD;
  const minY = top - PAD;
  const w = 2 * (right - CX) + 2 * PAD;
  const h = bottom - top + 2 * PAD;
  return {
    viewBox: `${f(minX)} ${f(minY)} ${f(w)} ${f(h)}`,
    box: { left: f(minX), top: f(minY), width: f(w), height: f(h) },
    band: bandPath(),
    tails: [tailPath(-1), tailPath(1)],
    text: textPath(),
    textLength: lineLength,
    wordLength: f(lineLength - 2 * WORD_MARGIN),
    bandWidthRatio: (2 * (onCurve(R_OUT, BAND_HALF_DEG).x - CX)) / 100,
    rise: -top / 100,
    widthRatio: (2 * (right - CX)) / 100,
    corners: {
      bandInner: [onCurve(R_IN, -BAND_HALF_DEG), onCurve(R_IN, BAND_HALF_DEG)],
      bandOuter: [onCurve(R_OUT, -BAND_HALF_DEG), onCurve(R_OUT, BAND_HALF_DEG)],
      tailInnerStart: onCurve(TAIL_R_IN, TAIL_START_DEG),
      tailOuterEnd,
      tailInnerEnd,
    },
  };
}
