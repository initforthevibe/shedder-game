import { expect, test } from "vitest";
import { placeSeats } from "../seatLayout";

const pos = (n: number, me: number | null) => Object.fromEntries(placeSeats(n, me).map((p) => [p.seat, p.position]));

test("four players, me at seat 0", () => {
  expect(pos(4, 0)).toEqual({ 0: "bottom", 1: "left", 2: "across", 3: "right" });
});
test("four players, me at seat 2 rotates clockwise", () => {
  expect(pos(4, 2)).toEqual({ 2: "bottom", 3: "left", 0: "across", 1: "right" });
});
test("three players", () => {
  expect(pos(3, 0)).toEqual({ 0: "bottom", 1: "left", 2: "right" });
  expect(pos(3, 2)).toEqual({ 2: "bottom", 0: "left", 1: "right" });
});
test("two players", () => {
  expect(pos(2, 0)).toEqual({ 0: "bottom", 1: "across" });
  expect(pos(2, 1)).toEqual({ 1: "bottom", 0: "across" });
});
test("spectator sees seat 0 at the bottom", () => {
  expect(pos(4, null)).toEqual({ 0: "bottom", 1: "left", 2: "across", 3: "right" });
});
test("unsupported sizes give an empty layout", () => {
  expect(placeSeats(5, 0)).toEqual([]);
  expect(placeSeats(0, null)).toEqual([]);
});
test("an out-of-range or negative mySeat is treated like a spectator", () => {
  const spectator = placeSeats(4, null);
  for (const bad of [4, 7, -1]) {
    const out = placeSeats(4, bad);
    expect(out).toEqual(spectator);
    expect(out.every((p) => p.position !== undefined)).toBe(true);
  }
  expect(placeSeats(2, 2)).toEqual(placeSeats(2, null));
});
