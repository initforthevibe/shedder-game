import { describe, expect, test } from "vitest";
import { starsForFinish } from "../pass";

describe("stars earned from placement and actual power-up use", () => {
  for (const players of [2, 3, 4]) {
    test(`all placements at a ${players}-seat table`, () => {
      for (let i = 0; i < players; i++) {
        const order = Array.from({ length: players }, (_, j) => i === j ? "you" : "bot-" + j);
        const last = i === players - 1;
        expect(starsForFinish(order, false)).toBe(last ? 0 : i === 0 ? 3 : 2);
        expect(starsForFinish(order, true)).toBe(last ? 0 : 1);
      }
    });
  }

  test("early exits use the original seat count", () => {
    expect(starsForFinish(["you"], false, 4)).toBe(3);
    expect(starsForFinish(["bot-1", "you"], false, 4)).toBe(2);
    expect(starsForFinish(["bot-1", "you"], true, 4)).toBe(1);
    expect(starsForFinish(["bot-1", "you"], false, 2)).toBe(0);
    expect(starsForFinish(["bot", "me"], false, 3, "me")).toBe(2);
  });

  test("an unfinished player earns nothing", () => {
    expect(starsForFinish([], false, 4)).toBe(0);
    expect(starsForFinish(["bot-1"], true, 4)).toBe(0);
  });
});
