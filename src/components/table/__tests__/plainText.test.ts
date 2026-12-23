import { describe, expect, test } from "vitest";
import { plainText } from "../moments/plainText";

describe("plainText", () => {
  test("drops a trailing emoji", () => {
    expect(plainText("Mara ate the pile \u{1F4A9}")).toBe("Mara ate the pile");
    expect(plainText("Picked up the pile \u{1F62C}")).toBe("Picked up the pile");
    expect(plainText("TAX FORFEITED ⏱")).toBe("TAX FORFEITED");
  });
  test("leaves plain text and card glyphs alone", () => {
    expect(plainText("SKIP")).toBe("SKIP");
    expect(plainText("Done swapping ✓")).toBe("Done swapping ✓");
    expect(plainText("Played 2 cards!")).toBe("Played 2 cards!");
  });
});
