import { expect, test } from "vitest";
import { AVATAR_R, OVERLAP, R_IN, WORD_MARGIN, fromAvatarCentre, onCurve, ribbonGeometry } from "../ribbonGeometry";
import { tableSizes, type SizeTier } from "../tableSizes";

const G = ribbonGeometry();
/** Every avatar size the table draws (phone: 40px under 720px tall, 52px from there). */
const AVATAR_PX = [40, 52, 60, 68, 72, 80];
const RING_PX = 3;
const OUTLINE_HALF_PX = 1.5;

test("the band's inner edge reaches into the ring only, never the face, at every avatar size", () => {
  // Deepest point is straight up.
  const top = onCurve(R_IN, 0);
  expect(AVATAR_R - fromAvatarCentre(top)).toBeCloseTo(OVERLAP, 6);
  for (let deg = -32; deg <= 32; deg += 1) {
    expect(AVATAR_R - fromAvatarCentre(onCurve(R_IN, deg))).toBeLessThanOrEqual(OVERLAP + 1e-9);
  }
  for (const px of AVATAR_PX) {
    // The fill plus the inner half of the 3px outline stay inside the 3px ink ring.
    expect((OVERLAP * px) / 100 + OUTLINE_HALF_PX).toBeLessThanOrEqual(RING_PX);
  }
});

test("the band's ends sit outside the ring (no corner on the face)", () => {
  for (const p of G.corners.bandInner) expect(fromAvatarCentre(p)).toBeGreaterThan(AVATAR_R);
});

test("the tails start behind the ring and stick out past the band", () => {
  expect(fromAvatarCentre(G.corners.tailInnerStart)).toBeLessThan(AVATAR_R);
  expect(G.corners.tailOuterEnd.x).toBeGreaterThan(G.corners.bandOuter[1].x);
});

test("the band is about 1.17 times the avatar wide, 1.36 with the tails, and centred", () => {
  expect(G.bandWidthRatio).toBeCloseTo(1.168, 3);
  expect(G.widthRatio).toBeCloseTo(1.363, 3);
  expect(G.box.left + G.box.width / 2).toBeCloseTo(50, 1);
});

test("SHITHEAD is set to a fixed length inside the text line, with a margin at each end", () => {
  expect(G.textLength).toBeCloseTo(105.22, 2);
  expect(G.wordLength).toBeCloseTo(G.textLength - 2 * WORD_MARGIN, 1);
  expect(G.wordLength).toBeCloseTo(98.02, 2);
  // Lilita One "SHITHEAD" at 22 units measures about 99 units in the browser: the fixed length
  // changes its natural width by about 1%.
  expect(Math.abs(G.wordLength - 99.3) / 99.3).toBeLessThan(0.02);
});

test("on a short phone the across seat's ribbon stays inside the felt (10px gap, 4px nudge, no tax scale)", () => {
  const AVATAR = 40;
  const GAP = 10;
  const NUDGE = 4;
  expect(G.rise * AVATAR + OUTLINE_HALF_PX).toBeLessThanOrEqual(GAP + NUDGE);
  // With the 10% tax scale (around the centre) it would not fit: that is why that seat keeps its size there.
  expect(AVATAR * (1.1 * G.rise + 0.05) + OUTLINE_HALF_PX).toBeGreaterThan(GAP + NUDGE);
});

test("the paths are well formed", () => {
  for (const d of [G.band, ...G.tails, G.text]) {
    expect(d).toMatch(/^M [-\d. ]+/);
    expect(d).not.toMatch(/NaN/);
  }
});

/** px numbers in a `mb-[Npx]` class string. */
const pxIn = (cls: string) => [...cls.matchAll(/mb-\[(\d+)px\]/g)].map((m) => Number(m[1]));

test("bubbles over a ribbon clear its rise, also scaled up 10% in the stupid tax", () => {
  const need = (px: number) => Math.ceil(px * (1.1 * G.rise + 0.05)) + 4;
  const phone = tableSizes("phone");
  for (const cls of [phone.ribbonLift.opp, phone.ribbonLift.mine]) {
    const [short, tall] = pxIn(cls);
    expect(short).toBeGreaterThanOrEqual(need(40));
    expect(tall).toBeGreaterThanOrEqual(need(52));
  }
  for (const t of ["desktop", "desktopLg"] as SizeTier[]) {
    const s = tableSizes(t);
    expect(pxIn(s.ribbonLift.opp)[0]).toBeGreaterThanOrEqual(need(s.avatar.px));
    expect(pxIn(s.ribbonLift.mine)[0]).toBeGreaterThanOrEqual(need(s.myAvatar.px));
  }
});
