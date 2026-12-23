import { describe, expect, test } from "vitest";
import { DEFAULT_TIPS, migrateLegacy, parseTips, serializeTips } from "../tipsPref";

describe("tips store parsing", () => {
  test("a fresh device: tips on, nothing seen, no tour yet", () => {
    expect(parseTips(null)).toEqual(DEFAULT_TIPS);
  });
  test("round-trips", () => {
    const s = { on: false, seen: new Set(["turn.first", "swap.start"]), tour: true };
    expect(parseTips(serializeTips(s))).toEqual(s);
  });
  test("malformed or odd values fall back safely (tips stay on)", () => {
    expect(parseTips("{oops")).toEqual(DEFAULT_TIPS);
    expect(parseTips('{"on":"no","seen":[1,"ctl.menu"],"tour":"yes"}')).toEqual({
      on: true,
      seen: new Set(["ctl.menu"]),
      tour: false,
    });
  });
});

describe("migrating the old swap balloon switch", () => {
  test("a device that hid the swap balloon has seen the four swap tips", () => {
    expect([...migrateLegacy(null, "hidden").seen].sort()).toEqual(["swap.done", "swap.pickFaceUp", "swap.pickHand", "swap.start"]);
  });
  test("no old switch, or tips already stored: nothing changes", () => {
    expect(migrateLegacy(null, null)).toEqual(DEFAULT_TIPS);
    expect(migrateLegacy('{"on":true,"seen":[],"tour":false}', "hidden").seen.size).toBe(0);
  });
});
