import { describe, expect, it } from "vitest";
import { RULES_CHAPTERS, legacyHashToRulesPath } from "../rulesChapters";

describe("RULES_CHAPTERS", () => {
  it("lists the seven chapters in reading order", () => {
    expect(RULES_CHAPTERS.map((c) => c.slug)).toEqual([
      "setup", "card-types", "special-cards", "base-rules", "variants", "prison-rules", "quick-ref",
    ]);
  });
  it("gives each chapter a distinct card", () => {
    expect(new Set(RULES_CHAPTERS.map((c) => c.card)).size).toBe(7);
  });
});

describe("legacyHashToRulesPath", () => {
  it("maps old homepage anchors to the rules page", () => {
    expect(legacyHashToRulesPath("#setup")).toBe("/rules#setup");
    expect(legacyHashToRulesPath("#quick-ref")).toBe("/rules#quick-ref");
  });
  it("ignores everything else", () => {
    expect(legacyHashToRulesPath("")).toBeNull();
    expect(legacyHashToRulesPath("#")).toBeNull();
    expect(legacyHashToRulesPath("#how-it-plays")).toBeNull();
    expect(legacyHashToRulesPath("#setup/../x")).toBeNull();
  });
});
