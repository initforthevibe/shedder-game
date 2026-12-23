import { describe, expect, it } from "vitest";
import { quickPlayLabel, stealLabel } from "../ActionBar";

describe("stealLabel (the steal pill names the cards you add)", () => {
  it("one card, no plural", () => expect(stealLabel("9", 1)).toBe("Steal: play your 9"));
  it("number ranks take an s", () => {
    expect(stealLabel("9", 2)).toBe("Steal: play your 9s");
    expect(stealLabel("10", 3)).toBe("Steal: play your 10s");
  });
  it("letter ranks take an apostrophe", () => expect(stealLabel("A", 2)).toBe("Steal: play your A's"));
});

describe("quickPlayLabel (DEV-1172: the drawn-card pill)", () => {
  it("one card", () => expect(quickPlayLabel("7", 1)).toBe("Quick play: your 7"));
  it("several cards", () => expect(quickPlayLabel("K", 2)).toBe("Quick play: your K's"));
});
