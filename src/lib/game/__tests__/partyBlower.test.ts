import { describe, expect, test } from "vitest";
import { pickPartySound } from "../partyBlower";

describe("pickPartySound", () => {
  test("the winner gets an even coin flip between the blower and the cheer", () => {
    expect(pickPartySound(true, () => 0)).toBe("blower");
    expect(pickPartySound(true, () => 0.49)).toBe("blower");
    expect(pickPartySound(true, () => 0.5)).toBe("cheer");
    expect(pickPartySound(true, () => 0.99)).toBe("cheer");
  });
  test("second and third place always get the blower", () => {
    for (const r of [0, 0.5, 0.99]) expect(pickPartySound(false, () => r)).toBe("blower");
  });
});
