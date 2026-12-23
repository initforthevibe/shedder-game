import { describe, expect, test } from "vitest";
import { basicConfig, southAfricanConfig } from "@/engine/types";
import { tourCards } from "../tour";

describe("tourCards", () => {
  test("four cards: goal, your cards, a turn, special cards", () => {
    expect(tourCards(basicConfig()).map((c) => c.title)).toEqual(["The goal", "Your cards", "A turn", "Special cards"]);
  });
  test("the special cards follow the table's rules", () => {
    const basic = tourCards(basicConfig())[3].rows!.map((r) => r.text);
    const sa = tourCards(southAfricanConfig())[3].rows!.map((r) => r.text);
    expect(basic).toContain("Burn");
    expect(basic).not.toContain("Joker");
    expect(sa).toEqual(expect.arrayContaining(["Burn", "Skip", "Joker"]));
    expect(sa.length).toBeGreaterThan(basic.length);
  });
});
