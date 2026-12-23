import { expect, test } from "vitest";
import { isWinner } from "../parts-helpers";

test("the crown goes to the first player out, and only once someone is out", () => {
  expect(isWinner([], "a")).toBe(false);
  expect(isWinner(["a"], "a")).toBe(true);
  expect(isWinner(["a", "b"], "b")).toBe(false);
});
