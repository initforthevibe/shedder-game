import { expect, test } from "vitest";
import { anchorFor, pointerFor } from "../pointerPlacement";

test("the fingertip touches the ring straight behind the pointing direction", () => {
  expect(anchorFor(0)).toEqual({ x: 0, y: 50 }); // pointing right: touches the left edge
  expect(anchorFor(90)).toEqual({ x: 50, y: 0 }); // pointing down: touches the top
  expect(anchorFor(180)).toEqual({ x: 100, y: 50 });
  expect(anchorFor(270)).toEqual({ x: 50, y: 100 });
  for (let a = 0; a < 360; a += 15) {
    const { x, y } = anchorFor(a);
    expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(50, 0);
  }
});

test("each seat points at its avatar from its free side", () => {
  expect(pointerFor("bottom")).toEqual({ angle: 140, anchor: { x: 88.3, y: 17.9 }, flip: true });
  expect(pointerFor("left")).toEqual({ angle: 70, anchor: { x: 32.9, y: 3 }, flip: false });
  expect(pointerFor("right")).toEqual({ angle: 110, anchor: { x: 67.1, y: 3 }, flip: true });
  expect(pointerFor("across")).toEqual({ angle: 0, anchor: { x: 0, y: 50 }, flip: false });
});

test("your place in a joker stand-off: the mirror of bottom, from the left, off your table cards", () => {
  expect(pointerFor("bottomLeft")).toEqual({ angle: 40, anchor: { x: 11.7, y: 17.9 }, flip: false });
  expect(pointerFor("bottomLeft").angle + pointerFor("bottom").angle).toBe(180);
  expect(pointerFor("bottomLeftLow")).toEqual({ angle: 30, anchor: { x: 6.7, y: 25 }, flip: false });
});

test("left and right are mirror images", () => {
  const l = pointerFor("left");
  const r = pointerFor("right");
  expect(l.angle + r.angle).toBe(180);
  expect(l.anchor.x + r.anchor.x).toBeCloseTo(100, 5);
  expect(l.anchor.y).toBe(r.anchor.y);
});

test("only a hand pointing leftward is mirrored, so the thumb stays on top", () => {
  expect(pointerFor("bottom").flip).toBe(true);
  expect(pointerFor("left").flip).toBe(false);
  expect(pointerFor("right").flip).toBe(true);
  expect(pointerFor("across").flip).toBe(false);
});
