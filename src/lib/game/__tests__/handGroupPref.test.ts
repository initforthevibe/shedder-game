import { expect, test } from "vitest";
import { HAND_GROUP_KEY, parseHandGroup } from "../handGroupPref";

test("key", () => {
  expect(HAND_GROUP_KEY).toBe("shithead.handGroup");
});
test("only the exact string on turns grouping on", () => {
  expect(parseHandGroup("on")).toBe(true);
  expect(parseHandGroup("off")).toBe(false);
  expect(parseHandGroup(null)).toBe(false);
  expect(parseHandGroup("yes")).toBe(false);
  expect(parseHandGroup("ON")).toBe(false);
});
