import { describe, expect, test } from "vitest";
import { emptyHandHint } from "../HandModule";
import { MODULE_CHROME, lowerHeight, tableSizes } from "../tableSizes";

describe("hand module", () => {
  test("an empty-hand hint only when the hand is gone, naming where you play from", () => {
    expect(emptyHandHint("hand")).toBeNull();
    expect(emptyHandHint("faceUp")).toMatch(/table cards/);
    expect(emptyHandHint("hole")).toMatch(/face-down/);
  });
  test("the module frame costs exactly MODULE_CHROME of the lower part (phone: 217)", () => {
    expect(MODULE_CHROME).toBe(11);
    expect(lowerHeight(tableSizes("phone"), { tall: false, jump: false })).toBe(217);
  });
});
